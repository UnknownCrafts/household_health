"""Household Health: unify Companion app health sensors per household member."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.typing import ConfigType

from .const import CONF_DEVICES, DOMAIN
from .freshness import async_track_startup
from .frontend import async_register_frontend
from .resolver import resolve_sources

PLATFORMS = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type HouseholdHealthConfigEntry = ConfigEntry[dict[str, str]]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Load the Household Health Lovelace cards and watch for startup."""
    async_track_startup(hass)
    await async_register_frontend(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: HouseholdHealthConfigEntry) -> bool:
    """Set up a household member."""
    entry.runtime_data = resolve_sources(hass, entry.data[CONF_DEVICES])

    @callback
    def _registry_updated(event: Event[er.EventEntityRegistryUpdatedData]) -> None:
        # A Health Connect sensor was enabled/disabled/removed on a member's
        # phone: reload so canonical sensors appear or go away.
        if resolve_sources(hass, entry.data[CONF_DEVICES]) != entry.runtime_data:
            hass.config_entries.async_schedule_reload(entry.entry_id)

    entry.async_on_unload(
        hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, _registry_updated)
    )
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def _async_options_updated(hass: HomeAssistant, entry: HouseholdHealthConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: HouseholdHealthConfigEntry) -> bool:
    """Unload a household member."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
