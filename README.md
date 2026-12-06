# Household Health

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories)
[![Release](https://img.shields.io/github/v/release/UnknownCrafts/household_health)](https://github.com/UnknownCrafts/household_health/releases)
[![CI](https://github.com/UnknownCrafts/household_health/actions/workflows/ci.yml/badge.svg)](https://github.com/UnknownCrafts/household_health/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Everyone's health data in one Home Assistant dashboard, using only the
official **Home Assistant Companion app**. No extra phone apps, no cloud, no
accounts.

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=UnknownCrafts&repository=household_health&category=integration)

The Companion app can already publish health data as sensors, but each phone's
sensors have different names, units and update habits. Household Health picks
them up per person and gives everyone the same tidy set:

```
sensor.sam_steps        sensor.alex_steps
sensor.sam_sleep        sensor.alex_sleep
sensor.sam_heart_rate   sensor.alex_heart_rate
...
```

> **Status:** Android (Health Connect, so Samsung Health, Fitbit, Garmin,
> Oura... anything that syncs to it) and Wear OS watches. iPhone support is
> planned once it can be tested on a real device.

## Features

- **One set of sensors per person**, whatever phone they have
- **Phone + watch**: the freshest heart rate wins; the watch fills in steps if the phone has none
- **Consistent units**: grams → kg, metres → km, and so on
- **Midnight reset**: daily totals go to 0 at midnight even if a phone hasn't synced yet
- **Stale flag**: every sensor says when its phone last reported
- **Sleep stages** as an attribute on the sleep sensor
- **Dashboard cards**: activity rings for everyone, a daily steps chart and a
  sleep-stage timeline, with no configuration needed
- **Long-term statistics** for every metric, so history graphs just work
- **Local only**: reads existing sensors, makes no network calls

## Installation

### HACS (recommended)

1. Click the **Open in HACS** button above, or in HACS go to
   ⋮ → **Custom repositories**, add
   `https://github.com/UnknownCrafts/household_health` as type **Integration**.
2. Download **Household Health**.
3. Restart Home Assistant.

### Manual

Copy `custom_components/household_health` into your Home Assistant
`config/custom_components/` folder and restart.

## Setup

### 1. On each phone

1. **Samsung Health** (or your fitness app) → Settings → **Health Connect** →
   turn syncing on.
2. **Home Assistant app** → Settings → Companion app → **Manage sensors** →
   **Health Connect sensors** → turn on what you want to share and allow the
   permissions.
3. *(Optional)* If you use the Home Assistant **Wear OS** app on your watch,
   turn on its heart rate and step sensors too.

### 2. Add each person

[![Open your Home Assistant instance and start setting up Household Health.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=household_health)

Or go to **Settings → Devices & services → Add integration → Household Health**.

1. Enter their name and pick their phone (and watch, if it has the Wear OS app).
2. Untick anything they don't want shown. You can change this later under
   **Configure**.

Each person shows up as a device with their sensors.

### 3. Dashboard

#### Household Health cards

The integration ships two Lovelace cards and loads them automatically. After
installing or updating, refresh the browser. Then edit a dashboard, choose
**Add card** and search for **Household Health**. The cards find everyone
added in step 2 on their own, so no entity IDs are needed.

**Household Health**: a row of rings per person (steps, sleep and energy
against goals), resting heart rate, a warning when a phone hasn't synced,
and a bar chart of everyone's steps per day.

```yaml
type: custom:household-health-card
title: Family              # optional, default "Household Health"
members: [Sam, Alex]       # optional: who and in what order (default: everyone, A–Z)
goals:                     # optional
  steps: 10000
  sleep: 480               # minutes
  energy: 2500             # kcal
days: 7                    # optional: days in the steps chart, 1–31
show_chart: true           # optional
```

**Household Health sleep**: last night's sleep stages (awake, REM, light,
deep) as a timeline, with the time spent in each stage.

```yaml
type: custom:household-health-sleep-card
member: Sam                # optional, default: the first person
title: Last night          # optional, default "Sam's sleep"
```

Colours follow your theme. To change them, set CSS variables in your theme:
`--hh-steps-color`, `--hh-sleep-color`, `--hh-energy-color`,
`--hh-member-1` … `--hh-member-4`, and `--hh-stage-awake`/`-rem`/`-light`/`-deep`.

#### Ready-made dashboard

[dashboards/household.yaml](dashboards/household.yaml) is a full dashboard
using only built-in cards:

- **Household**: everyone side by side (steps gauge against a 10,000 goal,
  last night's sleep, resting heart rate) plus shared charts for steps per
  day, sleep per night and resting heart rate.
- **One view per person**:
  - Activity: steps gauge, 30-day steps and distance
  - Heart: today's heart rate, 30-day resting HR and HRV trends
  - Sleep: last night with a stage table, 30-day sleep trend
  - Body: weight and body fat over 90 days, plus when each phone last synced

To add it: **Settings → Dashboards → Add dashboard → New dashboard from
scratch**, open it, click the pencil, then **⋮ → Raw configuration editor**,
paste the file and save. Replace `sam`/`Sam` and `alex`/`Alex` with your
people's names, and delete cards for metrics a phone doesn't provide.

## Sensors

Each sensor is created only if the phone (or watch) provides it.

| Group | Sensors |
|---|---|
| Activity | Steps ⌚, Distance (km) ⌚, Floors ⌚, Total energy (kcal), Active energy (kcal)¹, Elevation gained (m), VO2 max |
| Heart | Heart rate ⌚, Resting heart rate, Heart rate variability², Blood pressure (systolic / diastolic) |
| Respiratory | Respiratory rate, Blood oxygen |
| Vitals | Body temperature, Basal body temperature, Blood glucose |
| Body | Weight (kg), Body fat, Lean body mass (kg), Height (cm), Bone mass (kg), Body water mass (kg), Basal metabolic rate |
| Nutrition | Hydration (mL) |
| Sleep | Sleep, Light / Deep / REM / Awake (min), Sleep start, Sleep end |

⌚ can also come from a Wear OS watch.
¹ Needs a Companion app version with the *Total active calories burned* sensor.
² Health Connect reports RMSSD; not comparable with Apple's SDNN.

Every sensor has these attributes:

| Attribute | Meaning |
|---|---|
| `source_entity` | Companion app sensor the value came from |
| `source_platform` | `health_connect` or `wear_os` |
| `source_updated` | When that sensor last reported |
| `measured_at` | When the reading was actually taken (the phone often re-sends old readings) |
| `stale` | `true` if the reading is old (6 h activity/heart, 36 h sleep, 30 days body) |
| `stages` | *(Sleep only)* list of `{stage, start, end}` |

## How values are chosen

- **Readings** (heart rate): if both phone and watch have one, the most
  recently *measured* wins. The phone re-sends its latest Health Connect
  reading on every update even when it's hours old, so report time alone
  isn't trusted.
- **Daily totals** (steps, distance, floors): the phone's Health Connect total
  wins. It already combines phone and watch through Samsung Health. The
  watch's own count is only used if the phone has no value. Switching back
  and forth would make the total jump down, which breaks history graphs.
- **No data** shows as `unavailable`, never as 0.

## Privacy

What reaches Home Assistant is decided **on the phone**, by which Companion
app sensors are turned on. Unticking a metric here only hides it from this
integration. Home Assistant has no per-entity permissions, so anyone with
access to your Home Assistant can still see the raw Companion app sensors.
All data stays in your Home Assistant.

## Troubleshooting

| Problem | Fix |
|---|---|
| "No Health Connect sensors found" | Turn on Health Connect sensors in the Companion app (Setup step 1), wait a minute, try again. |
| A sensor is missing | Your fitness app may not write that data to Health Connect (Samsung Health doesn't share everything). Check the raw sensor on the phone's device page. |
| Steps show 0 in the morning | Expected until the phone syncs after midnight. |
| Values look old | Check the `stale` and `source_updated` attributes. The Companion app updates on Android's schedule; opening the app forces a sync. |
| Cards are missing from **Add card**, or show "Custom element doesn't exist" | Hard-refresh the browser. In the Companion app, reset the frontend cache from the app settings. |
| A person is missing from the cards | The cards show everyone with a Household Health device. Check that the `members` names match the people's names in Home Assistant. |
| Integration doesn't appear | Check the logs for `household_health` and make sure the folder is at `config/custom_components/household_health`. |

## Known limitations

- History starts when you install it (no backfill).
- Android reports sleep in the morning when the phone syncs.
- iPhone isn't supported yet.

## Development

Uses [uv](https://docs.astral.sh/uv/) (Python version from `.python-version`):

```sh
uv sync                                     # create .venv with dev tools
uv run pytest --cov                         # tests + line/branch coverage (>= 95%)
uv run ruff check . && uv run ruff format --check .
uv run lizard custom_components frontend/src -C 10 -w -x "*/household_health/frontend/*"
                                            # cyclomatic complexity <= 10
npx jscpd                                   # duplicated code <= 3% (.jscpd.json)
uv run mutmut run && uv run mutmut results  # mutation testing (all mutants must be killed)
```

The cards are TypeScript + [Lit](https://lit.dev) in `frontend/`, bundled
with esbuild into `custom_components/household_health/frontend/`. The bundle
is committed so HACS installs need no build step:

```sh
cd frontend
npm ci
npm run typecheck && npm run lint && npm run format:check
npm test                                    # vitest + coverage (>= 95%)
npm run mutation                            # Stryker (all mutants must be killed)
npm run build                               # rebuild the bundle; commit it
```

CI runs all of these plus hassfest and HACS validation on every push and PR,
and fails if the committed bundle doesn't match the sources.

### Releases

Releases are automated with
[release-please](https://github.com/googleapis/release-please) and need
[Conventional Commit](https://www.conventionalcommits.org/) messages:

| Commit | Effect |
|---|---|
| `fix: ...` | patch release (0.1.0 → 0.1.1) |
| `feat: ...` | minor release (0.1.0 → 0.2.0) |
| `feat!: ...` / `BREAKING CHANGE:` | major (minor while on 0.x) |
| `docs:` `test:` `ci:` `chore:` `refactor:` | no release |

release-please keeps a release PR open. Merging it bumps the version in
`manifest.json`, `pyproject.toml` and `uv.lock`, updates `CHANGELOG.md`,
tags `vX.Y.Z` and publishes the GitHub release that HACS offers as an update.
