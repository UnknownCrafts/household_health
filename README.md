# Household Health

See everyone's health data in one Home Assistant dashboard, whatever phone they
use. Uses only the official Home Assistant Companion app: no extra apps, no
cloud, no cost.

**Status:** v0.1, Android (Health Connect + Wear OS watch) only. iPhone
support isn't wired up yet.

## How it works

The Companion app can publish Health Connect data (Samsung Health, Fitbit,
Garmin, … anything that syncs to Health Connect) as sensors. This integration
finds those sensors for each household member and turns them into one tidy set:
`sensor.<member>_steps`, `sensor.<member>_sleep`, `sensor.<member>_weight`, …
with consistent units, a midnight reset for daily totals, and a `stale` flag
when a phone hasn't synced for a while.

If the person also runs the Home Assistant Wear OS app on their watch, add the
watch too: its live heart rate is used when it's fresher than Health Connect,
and its step/distance/floor counts fill in if the phone has none.

## Setup

1. **On each phone**
   - Samsung Health → Settings → Health Connect: turn syncing on.
   - Home Assistant app → Settings → Companion app → Manage sensors →
     Health Connect sensors: turn on what you want to share, allow permissions.
2. **Install** — copy `custom_components/household_health` into your HA
   `config/custom_components/` (or add this repo as a custom HACS repository)
   and restart.
3. **Add a member** — Settings → Devices & services → Add integration →
   Household Health. Pick a name and their phone (and watch, if it has its own
   Companion app). Untick anything they don't want shown.
4. **Dashboard** — start from [dashboards/household.yaml](dashboards/household.yaml).

## Privacy

What reaches Home Assistant is decided **on the phone**, by which Health
Connect sensors are turned on. Unticking a metric in this integration only
hides it from the household view; Home Assistant has no per-entity permissions,
so anyone with access to HA can still see the raw Companion app sensors. All
data stays in your Home Assistant; this integration makes no network calls.

## Known limitations

- History starts when you install it (no backfill).
- Values update when the phone syncs; Android reports sleep in the morning.
- Samsung Health doesn't write some metrics (possibly resting heart rate, HRV)
  to Health Connect; those sensors stay unavailable.
- "Active energy" needs a Companion app version with the *Total active calories
  burned* sensor.

## Development

Uses [uv](https://docs.astral.sh/uv/) (Python version from `.python-version`):

```sh
uv sync                                   # create .venv with dev tools
uv run pytest --cov                       # tests + line/branch coverage (>= 95%)
uv run ruff check . && uv run ruff format --check .
uv run lizard custom_components -C 10 -w  # cyclomatic complexity <= 10
uv run mutmut run && uv run mutmut results  # mutation testing
```

CI runs all of these plus hassfest and HACS validation on every push and PR.
