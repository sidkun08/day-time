PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}
FREQUENCY_CAPS = {"high": 7, "medium": 4, "low": 2}


def _subtract_blocks(windows, occupied):
    """Return window segments with occupied blocks removed."""
    segments = []
    for window in sorted(windows, key=lambda w: w["startMin"]):
        current = [(window["startMin"], window["endMin"])]
        for block in occupied:
            remaining = []
            for start, end in current:
                if block["endMin"] <= start or block["startMin"] >= end:
                    remaining.append((start, end))
                    continue
                if block["startMin"] > start:
                    remaining.append((start, block["startMin"]))
                if block["endMin"] < end:
                    remaining.append((block["endMin"], end))
            current = remaining
        segments.extend((start, end) for start, end in current if end > start)
    segments.sort(key=lambda segment: segment[0])
    return segments


def _find_slot(windows, occupied, earliest_start, duration):
    """Find the earliest start >= earliest_start where duration fits."""
    for start, end in _subtract_blocks(windows, occupied):
        candidate = max(start, earliest_start)
        if candidate + duration <= end:
            return candidate
    return None


def _find_slot_at_end(windows, occupied, earliest_start, duration):
    """Find a slot as close to the end of a free work segment as possible."""
    for start, end in _subtract_blocks(windows, occupied):
        candidate = end - duration
        if candidate >= max(start, earliest_start):
            return candidate
    return None


def _conflicts(start, end, occupied):
    return [
        block
        for block in occupied
        if start < block["endMin"] and end > block["startMin"]
    ]


def _trim_break_blocks(blocks, occupied, start, end):
    """Shrink or remove user break blocks overlapping [start, end)."""
    changed = False
    for block in list(occupied):
        if block.get("kind") != "break" or not block.get("entryId"):
            continue
        if block["endMin"] <= start or block["startMin"] >= end:
            continue

        if block["startMin"] < start < block["endMin"]:
            block["endMin"] = start
        elif start <= block["startMin"] and block["endMin"] <= end:
            occupied.remove(block)
            if block in blocks:
                blocks.remove(block)
            changed = True
            continue
        elif block["startMin"] < end < block["endMin"]:
            block["startMin"] = end
        else:
            block["endMin"] = start

        if block["endMin"] <= block["startMin"]:
            occupied.remove(block)
            if block in blocks:
                blocks.remove(block)
        changed = True
    return changed


def _add_block(blocks, occupied, entry_id, title, kind, start, duration):
    block = {
        "kind": kind,
        "title": title,
        "startMin": start,
        "endMin": start + duration,
        "entryId": entry_id,
    }
    blocks.append(block)
    occupied.append(block)
    return block


def build_schedule(template, entries, productivity):
    """Place the day's fixed events and repeat them by priority frequency.

    Conflicts are resolved by finding the next free slot, or by shrinking
    user-created break blocks when that is what makes room. Template fixed
    blocks (sleep and meals) are never moved or shortened.
    """
    targets = template.get("targets", {})
    if productivity not in targets:
        raise ValueError(f"Unknown productivity tier: {productivity}")

    work_windows = template.get("workWindows", [])
    fixed_blocks = template.get("fixedBlocks", [])
    capacity = sum(end - start for start, end in _subtract_blocks(work_windows, fixed_blocks))
    target = min(targets[productivity], capacity)

    day_start = min((w["startMin"] for w in work_windows), default=480)
    day_end = max((w["endMin"] for w in work_windows), default=1440)
    day_window = [{"startMin": day_start, "endMin": day_end}]

    blocks = []
    occupied = []
    for fixed in fixed_blocks:
        block = {
            "kind": fixed.get("kind", "break"),
            "title": fixed.get("title", "Break"),
            "startMin": fixed["startMin"],
            "endMin": fixed["endMin"],
        }
        blocks.append(block)
        occupied.append(block)

    unscheduled = []
    scheduled_min = 0
    placed_events = []
    active_entries = [entry for entry in entries if not entry.get("completed")]

    # Phase 1a: place break events first so work events can trim them.
    break_entries = sorted(
        (entry for entry in active_entries if entry.get("kind", "work") == "break"),
        key=lambda entry: (
            PRIORITY_ORDER.get(entry.get("priority"), 99),
            int(entry.get("startMin", 0)),
            entry.get("title", ""),
        ),
    )
    for entry in break_entries:
        title = entry.get("title", "Untitled")
        start = int(entry.get("startMin", 0))
        duration = int(entry.get("durationMin", 0))
        if duration <= 0:
            unscheduled.append(
                {
                    "entryId": entry.get("id"),
                    "title": title,
                    "remainingMin": duration,
                    "reason": "no space available",
                }
            )
            continue

        if _conflicts(start, start + duration, occupied):
            slot = _find_slot(day_window, occupied, start, duration)
            if slot is None:
                unscheduled.append(
                    {
                        "entryId": entry.get("id"),
                        "title": title,
                        "remainingMin": duration,
                        "reason": "no space available",
                    }
                )
                continue
            start = slot

        _add_block(blocks, occupied, entry.get("id"), title, "break", start, duration)
        placed_events.append(
            {
                "entry": entry,
                "title": title,
                "kind": "break",
                "duration": duration,
                "lastEnd": start + duration,
                "placed": 1,
            }
        )

    # Phase 1b: place work events, trimming user breaks or moving to free space.
    work_entries = sorted(
        (entry for entry in active_entries if entry.get("kind", "work") != "break"),
        key=lambda entry: (
            PRIORITY_ORDER.get(entry.get("priority"), 99),
            int(entry.get("startMin", 0)),
            entry.get("title", ""),
        ),
    )
    for entry in work_entries:
        title = entry.get("title", "Untitled")
        start = int(entry.get("startMin", 0))
        duration = int(entry.get("durationMin", 0))
        end = start + duration
        if duration <= 0:
            unscheduled.append(
                {
                    "entryId": entry.get("id"),
                    "title": title,
                    "remainingMin": duration,
                    "reason": "no space available",
                }
            )
            continue

        conflicts = _conflicts(start, end, occupied)
        if conflicts:
            only_breaks = all(
                block.get("kind") == "break" and block.get("entryId")
                for block in conflicts
            )
            if only_breaks:
                _trim_break_blocks(blocks, occupied, start, end)
            else:
                slot = _find_slot(work_windows, occupied, start, duration)
                if slot is not None:
                    start = slot
                else:
                    _trim_break_blocks(blocks, occupied, start, end)
                    slot = _find_slot(work_windows, occupied, start, duration)
                    if slot is not None:
                        start = slot

        if _conflicts(start, start + duration, occupied):
            unscheduled.append(
                {
                    "entryId": entry.get("id"),
                    "title": title,
                    "remainingMin": duration,
                    "reason": "no space available",
                }
            )
            continue

        _add_block(blocks, occupied, entry.get("id"), title, "work", start, duration)
        scheduled_min += duration
        placed_events.append(
            {
                "entry": entry,
                "title": title,
                "kind": "work",
                "duration": duration,
                "lastEnd": start + duration,
                "placed": 1,
            }
        )

    # Phase 2: repeats, only after the initial occurrence ends.
    placed_events.sort(
        key=lambda item: (
            PRIORITY_ORDER.get(item["entry"].get("priority"), 99),
            int(item["entry"].get("startMin", 0)),
            item["title"],
        )
    )
    for item in placed_events:
        entry = item["entry"]
        kind = item["kind"]
        duration = item["duration"]
        priority = entry.get("priority")
        cap = FREQUENCY_CAPS.get(priority, 1)
        windows = work_windows if kind == "work" else day_window
        finder = _find_slot_at_end if priority == "low" else _find_slot

        while item["placed"] < cap:
            if kind == "work" and scheduled_min + duration > target:
                break
            slot = finder(windows, occupied, item["lastEnd"], duration)
            if slot is None:
                break
            _add_block(
                blocks,
                occupied,
                entry.get("id"),
                item["title"],
                kind,
                slot,
                duration,
            )
            item["lastEnd"] = slot + duration
            item["placed"] += 1
            if kind == "work":
                scheduled_min += duration

    blocks.sort(key=lambda block: (block["startMin"], block["endMin"]))

    return {
        "blocks": blocks,
        "unscheduled": unscheduled,
        "scheduledMin": scheduled_min,
        "targetMin": target,
    }
