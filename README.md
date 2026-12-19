# day-time

A dynamic day scheduler. An Expo (SDK 56) mobile client talks to a Flask server backed by MongoDB.

You pick a productivity tier (low, medium, or high), add the events you want to fit into today, and day-time generates a full 24-hour schedule around fixed sleep and meal blocks. The schedule is saved per date, so reloading the app shows it right back, and tomorrow starts fresh from the template.

## What it does

- **Generates a daily schedule** from a seeded weekday or weekend template, based on the productivity tier you choose.
- **Handles today's events.** Add work or break events with a title, start time, duration, and priority. The scheduler places them around the fixed blocks and moves, shortens, or repeats them according to the rules below.
- **Shows the whole day.** The Schedule screen displays 00:00-24:00 in 24-hour time, with past blocks struck through and the current block highlighted.
- **Visualizes time on a clock.** The clock shows schedule arcs for the day and tints its face to match the active block.
- **Persists everything per date** in MongoDB, so schedules and entries survive reloads.

## Tech stack and libraries

### Client

- [Expo](https://expo.dev/) (SDK 56) and React Native
- TypeScript (the screens are `.tsx`)
- Expo Router-style file-based routing under `src/app/`
- npm for dependency management

### Server

- Python 3
- [Flask](https://flask.palletsprojects.com/) for the HTTP API
- MongoDB (local install or Atlas) for storage, accessed from `db.py`
- [pytest](https://docs.pytest.org/) for tests
- [mongomock](https://github.com/mongomock/mongomock) so tests run without a live MongoDB

Exact package versions are pinned in `package.json` (client) and `server/requirements.txt` (server).

## Project layout

```
day-time/
├── src/                    # Expo app
│   └── app/
│       └── schedule.tsx    # Main scheduler screen
├── server/                 # Flask API
│   ├── server.py           # HTTP routes
│   ├── scheduler.py        # Pure scheduling logic
│   ├── templates.py        # Seeded weekday/weekend templates
│   ├── db.py               # MongoDB access
│   ├── requirements.txt    # Python dependencies
│   └── tests/              # pytest suite (uses mongomock)
├── .env.example            # Environment variable template
└── package.json            # Client dependencies and scripts
```

## Templates and scheduling

### Fixed day base (every day)

| Block     | Time        |
| --------- | ----------- |
| Sleep     | 00:00-08:00 |
| Breakfast | 10:30-11:30 |
| Lunch     | 13:00-14:00 |
| Dinner    | 20:30-21:30 |

### Work windows

08:00-10:30, 11:30-13:00, 14:00-20:30, and 21:30-24:00.

### Productivity targets

| Tier   | Weekday | Weekend |
| ------ | ------- | ------- |
| Low    | 7h      | 6h      |
| Medium | 9h      | 8h      |
| High   | 11h     | 10h     |

### Events

Events are added for **today only**. They are saved per date, so the next day starts fresh from the template. Each event has:

- `title`
- `startMin`: start time in minutes
- `durationMin`: 20, 40, or 60 minutes
- `kind`: `work` or `break`
- `priority`: `low`, `medium`, or `high`

Placement rules:

- **Initial occurrence** starts at its requested time when possible. If that slot is occupied, the event moves to the next free work slot. If no slot is free, overlapping user break time is shortened to make room. Sleep and meal blocks never move or shrink.
- **Repeats** appear only after the initial occurrence ends. Priority caps the repeat frequency: high 7, medium 4, low 2. Low-priority repeats are placed at the end of a work block.
- **Work vs. break:** work events count toward the daily target. Break events act like breaks and reduce available work time.
- **Editing:** events can be edited, deleted, or checked off. Completed events are excluded from the next schedule generation.

## Setup

1. **Configure the environment.** Create `.env` from `.env.example` and set:
   - `MONGODB_URI`: local MongoDB or Atlas connection string
   - `MONGODB_DB`: database name
   - `EXPO_PUBLIC_API_URL`: the server URL. Use your machine's LAN IP when testing on a physical device.

2. **Start MongoDB** locally, or use Atlas.

3. **Install and run the server:**

   ```sh
   python3 -m venv .venv
   .venv/bin/pip install -r server/requirements.txt
   .venv/bin/python server/server.py
   ```

   The API listens on `http://0.0.0.0:8080`.

4. **Run the app:**

   ```sh
   npm install
   npm start
   ```

## Usage

Open the Schedule screen, pick a productivity tier to generate today's schedule, then add, edit, delete, or check off events. The schedule is saved to MongoDB for the date and shown again on reload.

## Tests

```sh
.venv/bin/python -m pytest server/tests
```

Tests use `mongomock`, so no running MongoDB is required.

## API

### Entries

| Method | Endpoint                          | Description                 |
| ------ | --------------------------------- | --------------------------- |
| GET    | `/api/entries?date=YYYY-MM-DD`    | List entries for a date     |
| POST   | `/api/entries`                    | Create an entry             |
| PUT    | `/api/entries/<id>`               | Update an entry             |
| DELETE | `/api/entries/<id>`               | Delete an entry             |

### Templates

| Method | Endpoint               | Description         |
| ------ | ---------------------- | ------------------- |
| GET    | `/api/templates`       | List templates      |
| PUT    | `/api/templates/<id>`  | Update a template   |

### Schedule

| Method | Endpoint                                                          | Description                         |
| ------ | ----------------------------------------------------------------- | ----------------------------------- |
| GET    | `/api/schedule?date=YYYY-MM-DD[&productivity=low\|medium\|high]`  | Fetch the saved schedule for a date |
| POST   | `/api/schedule/generate`                                          | Generate and save a schedule        |

Generate request body:

```json
{
  "date": "YYYY-MM-DD",
  "productivity": "low | medium | high"
}
```
