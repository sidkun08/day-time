# day-time

Dynamic day scheduler: an Expo (SDK 56) client talks to a Flask server backed by MongoDB.

## Layout

- `src/` — Expo app (`src/app/schedule.tsx` is the main scheduler screen)
- `server/` — Flask API: templates, entries CRUD, schedule generation
  - `server.py` — HTTP routes
  - `scheduler.py` — pure scheduling logic
  - `templates.py` — seeded weekday/weekend templates
  - `db.py` — MongoDB access

## Templates & scheduling

- Fixed day base (every day): Sleep **00:00–08:00**, Breakfast **10:30–11:30**, Lunch **13:00–14:00**, Dinner **20:30–21:30**.
- Work windows: 08:00–10:30, 11:30–13:00, 14:00–20:30, 21:30–24:00.
- Productivity targets: weekday **7h low / 9h medium / 11h high**, weekend **6h / 8h / 10h**.

Events are added for **today only** (saved per date, so the next day starts fresh from the template):
- `title`, `startMin`, `durationMin` (20/40/60 minutes), `kind: work|break`, `priority: low|medium|high`.
- Initial occurrence starts at its requested time when possible. If that slot is occupied, the event moves to the next free work slot. If no slot is free, overlapping user break time is shortened to make room. Sleep and meal blocks never move or shrink.
- Repeats appear only after the initial occurrence ends: priority frequency caps **high 7 / medium 4 / low 2**. Low-priority repeats are placed at the end of a work block.
- Work events count toward the daily target; break events act like breaks and reduce available work time.
- Events can be edited, deleted, or checked off. Completed events are excluded from the next schedule generation.

On the Schedule screen, pick a productivity tier to generate today's schedule; it is saved per date in MongoDB and shown back on reload. The full 00:00–24:00 day is shown in 24-hour time, with past blocks struck through and the current block highlighted. The clock shows schedule arcs for the day and tints its face to match the active block.

## Setup

1. Create `.env` from `.env.example` and set `MONGODB_URI` (local MongoDB or Atlas), `MONGODB_DB`, and `EXPO_PUBLIC_API_URL` (your machine's LAN IP when testing on a device).
2. Start MongoDB locally (or use Atlas).
3. Install and run the server:

   ```sh
   python3 -m venv .venv
   .venv/bin/pip install -r server/requirements.txt
   .venv/bin/python server/server.py
   ```

   The API listens on `http://0.0.0.0:8080`.

4. Run the app:

   ```sh
   npm install
   npm start
   ```

## Tests

```sh
.venv/bin/python -m pytest server/tests
```

Tests use `mongomock`, so no running MongoDB is required.

## API

- `GET /api/entries?date=YYYY-MM-DD`, `POST /api/entries`, `PUT /api/entries/<id>`, `DELETE /api/entries/<id>`
- `GET /api/templates`, `PUT /api/templates/<id>`
- `GET /api/schedule?date=YYYY-MM-DD[&productivity=low|medium|high]`
- `POST /api/schedule/generate` with `{ "date": "YYYY-MM-DD", "productivity": "low|medium|high" }`
