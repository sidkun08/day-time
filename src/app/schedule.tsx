import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AddEntryButton } from '@/components/AddEntryButton';
import DividedClock from '@/components/dividedClockAM';
import { ThemedView } from '@/components/themed-view';
import FormInput from '@/components/user-entry';
import { useTheme } from '@/hooks/use-theme';
import {
  deleteEntry,
  generateSchedule,
  getEntries,
  getSchedule,
  updateEntry,
} from '@/lib/api';
import type { Entry, Priority, Schedule, ScheduleBlock } from '@/lib/types';

const TIERS: Priority[] = ['low', 'medium', 'high'];

const WEEKDAY_TARGETS: Record<Priority, number> = { low: 420, medium: 540, high: 660 };
const WEEKEND_TARGETS: Record<Priority, number> = { low: 360, medium: 480, high: 600 };

const pad = (value: number) => String(value).padStart(2, '0');

type TimelineRow = {
  kind: ScheduleBlock['kind'] | 'free';
  title: string;
  startMin: number;
  endMin: number;
  entryId?: string;
};

function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDateString(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function formatDateTitle(value: string): string {
  return parseDateString(value).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function formatMin(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  return `${pad(hours)}:${pad(mins)}`;
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
}

function currentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function buildTimelineRows(blocks: ScheduleBlock[]): TimelineRow[] {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin);
  const rows: TimelineRow[] = [];
  let cursor = 0;

  for (const block of sorted) {
    if (block.startMin > cursor) {
      rows.push({
        kind: 'free',
        title: 'Free',
        startMin: cursor,
        endMin: block.startMin,
      });
    }
    rows.push(block);
    cursor = Math.max(cursor, block.endMin);
  }

  if (cursor < 1440) {
    rows.push({ kind: 'free', title: 'Free', startMin: cursor, endMin: 1440 });
  }

  return rows;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export default function ScheduleDisplay() {
  const theme = useTheme();
  const [today] = useState(() => toDateString(new Date()));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [selectedTier, setSelectedTier] = useState<Priority>('medium');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [nowMin, setNowMin] = useState(currentMinutes);

  useEffect(() => {
    const id = setInterval(() => setNowMin(currentMinutes()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [entryList, savedSchedule] = await Promise.all([
          getEntries(today),
          getSchedule(today),
        ]);
        if (!active) return;
        setEntries(entryList);
        setSchedule(savedSchedule);
        if (savedSchedule) setSelectedTier(savedSchedule.productivity);
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [today]);

  const dayOfWeek = parseDateString(today).getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const targets = isWeekend ? WEEKEND_TARGETS : WEEKDAY_TARGETS;

  const handleSelectTier = async (tier: Priority) => {
    if (generating) return;
    setSelectedTier(tier);
    setGenerating(true);
    setError(null);
    try {
      const generated = await generateSchedule(today, tier);
      setSchedule(generated);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const refreshAfterEntryChange = async (previousSchedule: Schedule | null) => {
    const entryList = await getEntries(today);
    setEntries(entryList);
    if (previousSchedule) {
      const generated = await generateSchedule(today, previousSchedule.productivity);
      setSchedule(generated);
    }
  };

  const handleCreated = async () => {
    setShowForm(false);
    setEditingEntry(null);
    setError(null);
    try {
      await refreshAfterEntryChange(schedule);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await deleteEntry(id);
      await refreshAfterEntryChange(schedule);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleToggleCompleted = async (entry: Entry) => {
    setError(null);
    try {
      await updateEntry(entry.id, { completed: !entry.completed });
      await refreshAfterEntryChange(schedule);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleEdit = (entry: Entry) => {
    setEditingEntry(entry);
    setShowForm(true);
  };

  const handleAdd = () => {
    setEditingEntry(null);
    setShowForm(true);
  };

  const timelineRows = schedule ? buildTimelineRows(schedule.blocks) : [];

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <DividedClock blocks={schedule?.blocks} />

        <View style={styles.section}>
          <Text style={[styles.heading, { color: theme.text }]}>Today</Text>
          <Text style={[styles.dateTitle, { color: theme.text }]}>
            {formatDateTitle(today)}
          </Text>
          <Text style={[styles.muted, { color: theme.textSecondary }]}>
            {isWeekend ? 'Weekend template' : 'Weekday template'} · starts fresh each day
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[styles.subheading, { color: theme.text }]}>
            How productive is today?
          </Text>
          <View style={styles.tierRow}>
            {TIERS.map((tier) => {
              const selected = selectedTier === tier;
              return (
                <Pressable
                  key={tier}
                  style={[
                    styles.tierButton,
                    { borderColor: selected ? '#2563EB' : theme.textSecondary },
                    selected && styles.tierButtonSelected,
                  ]}
                  onPress={() => handleSelectTier(tier)}
                  disabled={generating}
                >
                  <Text style={[styles.tierName, { color: selected ? '#fff' : theme.text }]}>
                    {tier}
                  </Text>
                  <Text
                    style={[
                      styles.tierHours,
                      { color: selected ? '#E5EDFF' : theme.textSecondary },
                    ]}
                  >
                    {formatDuration(targets[tier])}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {generating && <ActivityIndicator style={styles.spinner} />}
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {loading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : (
          <>
            {schedule ? (
              <View style={styles.section}>
                <Text style={[styles.subheading, { color: theme.text }]}>
                  {formatDuration(schedule.scheduledMin)} work scheduled of{' '}
                  {formatDuration(schedule.targetMin)}
                </Text>
                {timelineRows.map((row, index) => {
                  const past = row.endMin <= nowMin;
                  const active = row.startMin <= nowMin && nowMin < row.endMin;
                  return (
                    <View
                      key={`${row.startMin}-${row.endMin}-${index}`}
                      style={[
                        styles.blockRow,
                        row.kind === 'work' && styles.workBlock,
                        row.kind === 'meal' && styles.mealBlock,
                        row.kind === 'break' && styles.breakBlock,
                        row.kind === 'sleep' && styles.sleepBlock,
                        row.kind === 'free' && styles.freeBlock,
                        active && styles.activeBlock,
                        past && styles.pastBlock,
                      ]}
                    >
                      <Text
                        style={[
                          styles.blockTime,
                          { color: past ? theme.textSecondary : theme.text },
                          past && styles.strikeText,
                        ]}
                      >
                        {formatMin(row.startMin)} – {formatMin(row.endMin)}
                      </Text>
                      <Text
                        style={[
                          styles.blockTitle,
                          { color: past ? theme.textSecondary : theme.text },
                          past && styles.strikeText,
                        ]}
                      >
                        {row.title}
                      </Text>
                      <Text
                        style={[
                          styles.blockKind,
                          { color: theme.textSecondary },
                          past && styles.strikeText,
                        ]}
                      >
                        {row.kind}
                      </Text>
                    </View>
                  );
                })}

                {schedule.unscheduled.length > 0 && (
                  <View style={styles.unscheduled}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>
                      Couldn&apos;t fit
                    </Text>
                    {schedule.unscheduled.map((item, index) => (
                      <Text key={`${item.entryId}-${index}`} style={styles.unscheduledText}>
                        {item.title} — {formatDuration(item.remainingMin)} ({item.reason})
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <Text style={[styles.muted, { color: theme.textSecondary }]}>
                Pick a productivity level to generate today&apos;s schedule.
              </Text>
            )}

            <View style={styles.section}>
              <Text style={[styles.subheading, { color: theme.text }]}>Events</Text>
              {entries.length === 0 ? (
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  No events yet. Add one to build today&apos;s schedule.
                </Text>
              ) : (
                entries.map((entry) => {
                  const ended = entry.startMin + entry.durationMin <= nowMin;
                  const dimmed = entry.completed || ended;
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.entryRow,
                        { backgroundColor: theme.backgroundElement },
                        dimmed && styles.dimmedRow,
                      ]}
                    >
                      <Pressable
                        onPress={() => handleToggleCompleted(entry)}
                        hitSlop={8}
                        style={styles.checkbox}
                      >
                        <Text style={[styles.checkboxText, { color: theme.text }]}>
                          {entry.completed ? '☑' : '☐'}
                        </Text>
                      </Pressable>
                      <View style={styles.entryInfo}>
                        <Text
                          style={[
                            styles.entryTitle,
                            { color: theme.text },
                            dimmed && styles.strikeText,
                          ]}
                        >
                          {entry.title}
                        </Text>
                        <Text
                          style={[
                            styles.entryMeta,
                            { color: theme.textSecondary },
                            dimmed && styles.strikeText,
                          ]}
                        >
                          {formatMin(entry.startMin)} · {formatDuration(entry.durationMin)} ·{' '}
                          {entry.kind} · {entry.priority} priority
                        </Text>
                      </View>
                      <Pressable onPress={() => handleEdit(entry)} hitSlop={8}>
                        <Text style={[styles.editText, { color: theme.textSecondary }]}>
                          Edit
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => handleDelete(entry.id)} hitSlop={8}>
                        <Text style={styles.deleteText}>✕</Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </View>

            {showForm && (
              <FormInput
                key={editingEntry?.id ?? 'new'}
                date={today}
                entry={editingEntry}
                onCreated={handleCreated}
                onCancel={() => {
                  setShowForm(false);
                  setEditingEntry(null);
                }}
              />
            )}
          </>
        )}
      </ScrollView>

      {!showForm && <AddEntryButton onNewEntry={handleAdd} />}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 32 },
  section: { gap: 8 },
  heading: { fontSize: 22, fontWeight: '700' },
  subheading: { fontSize: 16, fontWeight: '600' },
  muted: { fontSize: 13 },
  dateTitle: { fontSize: 18, fontWeight: '700' },
  tierRow: { flexDirection: 'row', gap: 8 },
  tierButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  tierButtonSelected: { backgroundColor: '#2563EB' },
  tierName: { fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
  tierHours: { fontSize: 12 },
  spinner: { marginVertical: 12 },
  errorText: { color: '#ff4444', fontSize: 13 },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 8,
  },
  workBlock: { backgroundColor: 'rgba(37, 99, 235, 0.25)' },
  mealBlock: { backgroundColor: 'rgba(34, 197, 94, 0.18)' },
  breakBlock: { backgroundColor: 'rgba(245, 158, 11, 0.22)' },
  sleepBlock: { backgroundColor: 'rgba(148, 163, 184, 0.18)' },
  freeBlock: { backgroundColor: 'rgba(148, 163, 184, 0.08)' },
  activeBlock: { borderWidth: 1, borderColor: '#2563EB' },
  pastBlock: { opacity: 0.45 },
  blockTime: { fontSize: 12, width: 128 },
  blockTitle: { fontSize: 13, fontWeight: '600', flex: 1 },
  blockKind: { fontSize: 11, textTransform: 'uppercase' },
  strikeText: { textDecorationLine: 'line-through' },
  unscheduled: { gap: 4, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '600' },
  unscheduledText: { color: '#ffb4b4', fontSize: 13 },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  dimmedRow: { opacity: 0.5 },
  checkbox: { paddingHorizontal: 2 },
  checkboxText: { fontSize: 18 },
  entryInfo: { flex: 1, gap: 2 },
  entryTitle: { fontSize: 14, fontWeight: '600' },
  entryMeta: { fontSize: 12, textTransform: 'capitalize' },
  editText: { fontSize: 12, fontWeight: '600', paddingHorizontal: 4 },
  deleteText: { color: '#ff4444', fontSize: 16, fontWeight: '600', paddingHorizontal: 8 },
});
