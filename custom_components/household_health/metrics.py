"""Canonical metric schema as data.

Each metric maps one canonical sensor to the Companion app sensor(s) that feed
it. Sources so far: Android phone (Health Connect sensors) and Wear OS watch
(Health Services sensors from the HA Wear OS app). iOS sources will be added
once verified on a real device.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum

from homeassistant.components.sensor import SensorDeviceClass, SensorStateClass
from homeassistant.const import (
    PERCENTAGE,
    UnitOfLength,
    UnitOfMass,
    UnitOfTemperature,
    UnitOfTime,
    UnitOfVolume,
)


class Kind(StrEnum):
    """How a metric behaves over time."""

    DAILY = "daily"  # total since local midnight, resets daily
    MEASUREMENT = "measurement"  # latest reading
    TIMESTAMP = "timestamp"  # a point in time


class Platform(StrEnum):
    """Where a source sensor's data comes from."""

    HEALTH_CONNECT = "health_connect"
    WEAR_OS = "wear_os"


@dataclass(frozen=True, slots=True)
class Source:
    """A Companion app sensor that can feed a metric."""

    sensor_id: str  # app sensor id: mobile_app unique_id minus "<webhook_id>_"
    platform: Platform
    scale: float = 1.0  # multiply source value by this


class Group(StrEnum):
    """Dashboard grouping."""

    ACTIVITY = "activity"
    HEART = "heart"
    RESPIRATORY = "respiratory"
    VITALS = "vitals"
    BODY = "body"
    NUTRITION = "nutrition"
    SLEEP = "sleep"


@dataclass(frozen=True, slots=True)
class Metric:
    """A canonical health metric."""

    key: str
    name: str
    group: Group
    kind: Kind
    unit: str | None
    android: str | None  # Health Connect sensor id without "health_connect_"
    android_scale: float = 1.0  # multiply source value by this
    wear: str | None = None  # Wear OS app sensor id (fallback / freshness)
    wear_scale: float = 1.0
    device_class: SensorDeviceClass | None = None
    icon: str | None = None
    stale_hours: float = 6
    precision: int | None = None
    note: str | None = None  # surfaced as an attribute

    @property
    def sources(self) -> tuple[Source, ...]:
        """Sources in priority order (Health Connect first)."""
        out: list[Source] = []
        if self.android:
            out.append(
                Source(
                    f"health_connect_{self.android}", Platform.HEALTH_CONNECT, self.android_scale
                )
            )
        if self.wear:
            out.append(Source(self.wear, Platform.WEAR_OS, self.wear_scale))
        return tuple(out)

    @property
    def state_class(self) -> SensorStateClass | None:
        """State class used for long-term statistics."""
        if self.kind is Kind.DAILY:
            return SensorStateClass.TOTAL_INCREASING
        if self.kind is Kind.MEASUREMENT:
            return SensorStateClass.MEASUREMENT
        return None


_SLEEP_STALE = 36
_BODY_STALE = 24 * 30

METRICS: tuple[Metric, ...] = (
    # Activity
    Metric(
        "steps",
        "Steps",
        Group.ACTIVITY,
        Kind.DAILY,
        "steps",
        "steps",
        wear="daily_steps",
        icon="mdi:shoe-print",
        precision=0,
    ),
    Metric(
        "distance",
        "Distance",
        Group.ACTIVITY,
        Kind.DAILY,
        UnitOfLength.KILOMETERS,
        "distance",
        android_scale=0.001,
        wear="daily_distance",
        wear_scale=0.001,
        device_class=SensorDeviceClass.DISTANCE,
        precision=2,
    ),
    Metric(
        "active_energy",
        "Active energy",
        Group.ACTIVITY,
        Kind.DAILY,
        "kcal",
        "total_active_calories_burned",
        icon="mdi:fire",
        precision=0,
        note="Needs Companion app with 'Total active calories burned'",
    ),
    Metric(
        "total_energy",
        "Total energy",
        Group.ACTIVITY,
        Kind.DAILY,
        "kcal",
        "total_calories_burned",
        icon="mdi:fire",
        precision=0,
    ),
    Metric(
        "floors",
        "Floors",
        Group.ACTIVITY,
        Kind.DAILY,
        "floors",
        "floors_climbed",
        wear="daily_floors",
        icon="mdi:stairs-up",
        precision=0,
    ),
    Metric(
        "elevation_gained",
        "Elevation gained",
        Group.ACTIVITY,
        Kind.DAILY,
        UnitOfLength.METERS,
        "elevation_gained",
        device_class=SensorDeviceClass.DISTANCE,
        precision=0,
    ),
    Metric(
        "vo2_max",
        "VO2 max",
        Group.ACTIVITY,
        Kind.MEASUREMENT,
        "mL/kg/min",
        "vo2_max",
        icon="mdi:lungs",
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    # Heart
    Metric(
        "heart_rate",
        "Heart rate",
        Group.HEART,
        Kind.MEASUREMENT,
        "bpm",
        "heart_rate",
        wear="heart_rate",
        icon="mdi:heart-pulse",
        precision=0,
    ),
    Metric(
        "resting_heart_rate",
        "Resting heart rate",
        Group.HEART,
        Kind.MEASUREMENT,
        "bpm",
        "resting_heart_rate",
        icon="mdi:heart",
        stale_hours=48,
        precision=0,
    ),
    Metric(
        "hrv",
        "Heart rate variability",
        Group.HEART,
        Kind.MEASUREMENT,
        UnitOfTime.MILLISECONDS,
        "heart_rate_variability",
        icon="mdi:heart-flash",
        stale_hours=48,
        precision=0,
        note="RMSSD (Health Connect); not comparable with Apple's SDNN",
    ),
    Metric(
        "bp_systolic",
        "Blood pressure systolic",
        Group.HEART,
        Kind.MEASUREMENT,
        "mmHg",
        "systolic_blood_pressure",
        icon="mdi:gauge",
        stale_hours=_BODY_STALE,
        precision=0,
    ),
    Metric(
        "bp_diastolic",
        "Blood pressure diastolic",
        Group.HEART,
        Kind.MEASUREMENT,
        "mmHg",
        "diastolic_blood_pressure",
        icon="mdi:gauge",
        stale_hours=_BODY_STALE,
        precision=0,
    ),
    # Respiratory / vitals
    Metric(
        "respiratory_rate",
        "Respiratory rate",
        Group.RESPIRATORY,
        Kind.MEASUREMENT,
        "breaths/min",
        "respiratory_rate",
        icon="mdi:lungs",
        stale_hours=48,
        precision=1,
    ),
    Metric(
        "spo2",
        "Blood oxygen",
        Group.RESPIRATORY,
        Kind.MEASUREMENT,
        PERCENTAGE,
        "oxygen_saturation",
        icon="mdi:water-percent",
        stale_hours=48,
        precision=0,
    ),
    Metric(
        "body_temperature",
        "Body temperature",
        Group.VITALS,
        Kind.MEASUREMENT,
        UnitOfTemperature.CELSIUS,
        "body_temperature",
        device_class=SensorDeviceClass.TEMPERATURE,
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    Metric(
        "basal_body_temperature",
        "Basal body temperature",
        Group.VITALS,
        Kind.MEASUREMENT,
        UnitOfTemperature.CELSIUS,
        "basal_body_temperature",
        device_class=SensorDeviceClass.TEMPERATURE,
        stale_hours=_BODY_STALE,
        precision=2,
    ),
    Metric(
        "blood_glucose",
        "Blood glucose",
        Group.VITALS,
        Kind.MEASUREMENT,
        "mg/dL",
        "blood_glucose",
        device_class=SensorDeviceClass.BLOOD_GLUCOSE_CONCENTRATION,
        stale_hours=24,
        precision=0,
    ),
    # Body
    Metric(
        "weight",
        "Weight",
        Group.BODY,
        Kind.MEASUREMENT,
        UnitOfMass.KILOGRAMS,
        "weight",
        android_scale=0.001,
        device_class=SensorDeviceClass.WEIGHT,
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    Metric(
        "body_fat",
        "Body fat",
        Group.BODY,
        Kind.MEASUREMENT,
        PERCENTAGE,
        "body_fat",
        icon="mdi:percent",
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    Metric(
        "lean_body_mass",
        "Lean body mass",
        Group.BODY,
        Kind.MEASUREMENT,
        UnitOfMass.KILOGRAMS,
        "lean_body_mass",
        android_scale=0.001,
        device_class=SensorDeviceClass.WEIGHT,
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    Metric(
        "height",
        "Height",
        Group.BODY,
        Kind.MEASUREMENT,
        UnitOfLength.CENTIMETERS,
        "height",
        android_scale=100,
        device_class=SensorDeviceClass.DISTANCE,
        stale_hours=24 * 3650,
        precision=0,
    ),
    Metric(
        "bone_mass",
        "Bone mass",
        Group.BODY,
        Kind.MEASUREMENT,
        UnitOfMass.KILOGRAMS,
        "bone_mass",
        android_scale=0.001,
        device_class=SensorDeviceClass.WEIGHT,
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    Metric(
        "body_water_mass",
        "Body water mass",
        Group.BODY,
        Kind.MEASUREMENT,
        UnitOfMass.KILOGRAMS,
        "body_water_mass",
        android_scale=0.001,
        device_class=SensorDeviceClass.WEIGHT,
        stale_hours=_BODY_STALE,
        precision=1,
    ),
    Metric(
        "bmr",
        "Basal metabolic rate",
        Group.BODY,
        Kind.MEASUREMENT,
        "kcal/day",
        "basal_metabolic_rate",
        icon="mdi:fire",
        stale_hours=_BODY_STALE,
        precision=0,
    ),
    # Nutrition
    Metric(
        "hydration",
        "Hydration",
        Group.NUTRITION,
        Kind.DAILY,
        UnitOfVolume.MILLILITERS,
        "hydration",
        device_class=SensorDeviceClass.VOLUME,
        precision=0,
    ),
    # Sleep (most recent session)
    Metric(
        "sleep_duration",
        "Sleep",
        Group.SLEEP,
        Kind.MEASUREMENT,
        UnitOfTime.MINUTES,
        "sleep_duration",
        device_class=SensorDeviceClass.DURATION,
        icon="mdi:sleep",
        stale_hours=_SLEEP_STALE,
        precision=0,
    ),
    Metric(
        "sleep_light",
        "Light sleep",
        Group.SLEEP,
        Kind.MEASUREMENT,
        UnitOfTime.MINUTES,
        "sleep_light_duration",
        device_class=SensorDeviceClass.DURATION,
        stale_hours=_SLEEP_STALE,
        precision=0,
    ),
    Metric(
        "sleep_deep",
        "Deep sleep",
        Group.SLEEP,
        Kind.MEASUREMENT,
        UnitOfTime.MINUTES,
        "sleep_deep_duration",
        device_class=SensorDeviceClass.DURATION,
        stale_hours=_SLEEP_STALE,
        precision=0,
    ),
    Metric(
        "sleep_rem",
        "REM sleep",
        Group.SLEEP,
        Kind.MEASUREMENT,
        UnitOfTime.MINUTES,
        "sleep_rem_duration",
        device_class=SensorDeviceClass.DURATION,
        stale_hours=_SLEEP_STALE,
        precision=0,
    ),
    Metric(
        "sleep_awake",
        "Awake during sleep",
        Group.SLEEP,
        Kind.MEASUREMENT,
        UnitOfTime.MINUTES,
        "sleep_awake_duration",
        device_class=SensorDeviceClass.DURATION,
        stale_hours=_SLEEP_STALE,
        precision=0,
    ),
    Metric(
        "sleep_start",
        "Sleep start",
        Group.SLEEP,
        Kind.TIMESTAMP,
        None,
        "sleep_start",
        device_class=SensorDeviceClass.TIMESTAMP,
        stale_hours=_SLEEP_STALE,
    ),
    Metric(
        "sleep_end",
        "Sleep end",
        Group.SLEEP,
        Kind.TIMESTAMP,
        None,
        "sleep_end",
        device_class=SensorDeviceClass.TIMESTAMP,
        stale_hours=_SLEEP_STALE,
    ),
)

METRICS_BY_KEY: dict[str, Metric] = {m.key: m for m in METRICS}
