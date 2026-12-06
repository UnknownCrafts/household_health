"""Fixtures: a mobile_app phone exposing Health Connect sensors.

Sensor list mirrors a real Galaxy S25 (SM-S931W) on Companion app 2026.x:
entity_id suffix -> app sensor id (unique_id minus "<webhook_id>_").
The Galaxy Watch Ultra list mirrors the HA Wear OS app on that watch.
"""

from __future__ import annotations

from dataclasses import dataclass

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

WEBHOOK_ID = "0123456789abcdef0123456789abcdef"

# entity_id object suffix (as seen on device) -> Health Connect sensor id
_S25_HC: dict[str, str] = {
    "active_calories_burned": "active_calories_burned",
    "awake_duration": "sleep_awake_duration",
    "awake_in_bed_duration": "sleep_awake_in_bed_duration",
    "basal_body_temperature": "basal_body_temperature",
    "basal_metabolic_rate": "basal_metabolic_rate",
    "blood_glucose": "blood_glucose",
    "body_fat": "body_fat",
    "body_temperature": "body_temperature",
    "body_water_mass": "body_water_mass",
    "bone_mass": "bone_mass",
    "heart_rate": "heart_rate",
    "heart_rate_variability": "heart_rate_variability",
    "height": "height",
    "deep_sleep_duration": "sleep_deep_duration",
    "daily_steps": "steps",
    "daily_hydration": "hydration",
    "daily_floors": "floors_climbed",
    "daily_elevation_gained": "elevation_gained",
    "daily_distance": "distance",
    "diastolic_blood_pressure": "diastolic_blood_pressure",
    "lean_body_mass": "lean_body_mass",
    "oxygen_saturation": "oxygen_saturation",
    "out_of_bed_duration": "sleep_out_of_bed_duration",
    "light_sleep_duration": "sleep_light_duration",
    "rem_sleep_duration": "sleep_rem_duration",
    "respiratory_rate": "respiratory_rate",
    "resting_heart_rate": "resting_heart_rate",
    "sleep_duration": "sleep_duration",
    "weight": "weight",
    "vo2_max": "vo2_max",
    "unspecified_sleep_duration": "sleep_unspecified_duration",
    "unknown_sleep_stage_duration": "sleep_unknown_duration",
    "total_calories_burned": "total_calories_burned",
    "systolic_blood_pressure": "systolic_blood_pressure",
    "sleep_start": "sleep_start",
    "sleep_end": "sleep_end",
}
S25_SENSORS = {k: f"health_connect_{v}" for k, v in _S25_HC.items()}

WATCH_SENSORS: dict[str, str] = {
    "activity_state": "activity_state",
    "daily_calories": "daily_calories",
    "daily_distance": "daily_distance",
    "daily_floors": "daily_floors",
    "daily_steps": "daily_steps",
    "heart_rate": "heart_rate",
    "steps_sensor": "steps_sensor",
}


@dataclass
class Phone:
    device_id: str
    prefix: str  # entity_id prefix, e.g. "sensor.sm_s931w_"

    def entity(self, suffix: str) -> str:
        return f"{self.prefix}{suffix}"


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: None) -> None:
    """Load custom_components/ in every test."""


def add_phone(
    hass: HomeAssistant,
    name: str = "SM-S931W",
    slug: str = "sm_s931w",
    webhook_id: str = WEBHOOK_ID,
    sensors: dict[str, str] | None = None,
) -> Phone:
    """Register a mobile_app device and its sensor entities."""
    mobile_entry = MockConfigEntry(domain="mobile_app", data={"webhook_id": webhook_id})
    mobile_entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=mobile_entry.entry_id,
        identifiers={("mobile_app", webhook_id)},
        name=name,
        manufacturer="samsung",
    )
    ent_reg = er.async_get(hass)
    # Non-health sensor on the same device; must be ignored.
    ent_reg.async_get_or_create(
        "sensor",
        "mobile_app",
        f"{webhook_id}_battery_level",
        device_id=device.id,
        config_entry=mobile_entry,
        suggested_object_id=f"{slug}_battery_level",
    )
    for suffix, sensor_id in (sensors if sensors is not None else S25_SENSORS).items():
        ent_reg.async_get_or_create(
            "sensor",
            "mobile_app",
            f"{webhook_id}_{sensor_id}",
            device_id=device.id,
            config_entry=mobile_entry,
            suggested_object_id=f"{slug}_{suffix}",
        )
    return Phone(device.id, f"sensor.{slug}_")


@pytest.fixture
def phone(hass: HomeAssistant) -> Phone:
    return add_phone(hass)


@pytest.fixture
def watch(hass: HomeAssistant) -> Phone:
    return add_phone(
        hass,
        name="Galaxy Watch Ultra",
        slug="galaxy_watch",
        webhook_id="f" * 32,
        sensors=WATCH_SENSORS,
    )
