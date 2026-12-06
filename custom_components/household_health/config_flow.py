"""Config flow: one entry per household member."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    DeviceSelector,
    DeviceSelectorConfig,
    EntitySelector,
    EntitySelectorConfig,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    TextSelector,
)
from homeassistant.util import slugify

from .const import CONF_DEVICES, CONF_EXCLUDED, CONF_MEMBER_NAME, CONF_PERSON, DOMAIN
from .metrics import METRICS_BY_KEY
from .resolver import MOBILE_APP, resolve_sources

CONF_SHARED = "shared_metrics"


def _shared_schema(found: list[str], excluded: set[str]) -> vol.Schema:
    options = [SelectOptionDict(value=k, label=METRICS_BY_KEY[k].name) for k in found]
    default = [k for k in found if k not in excluded]
    return vol.Schema(
        {
            vol.Optional(CONF_SHARED, default=default): SelectSelector(
                SelectSelectorConfig(options=options, multiple=True)
            )
        }
    )


def _excluded(found: list[str], shared: list[str], previous: set[str]) -> list[str]:
    # Keep earlier exclusions for metrics that aren't currently present, so a
    # sensor re-enabled on the phone doesn't silently become shared again.
    return sorted((set(found) - set(shared)) | (previous - set(found)))


class HouseholdHealthConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add a household member."""

    VERSION = 1

    def __init__(self) -> None:
        self._data: dict[str, Any] = {}
        self._found: list[str] = []

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            name = user_input[CONF_MEMBER_NAME].strip()
            await self.async_set_unique_id(slugify(name))
            self._abort_if_unique_id_configured()
            sources = resolve_sources(self.hass, user_input[CONF_DEVICES])
            if not sources:
                errors["base"] = "no_health_sensors"
            else:
                self._data = {
                    CONF_MEMBER_NAME: name,
                    CONF_DEVICES: user_input[CONF_DEVICES],
                }
                if person := user_input.get(CONF_PERSON):
                    self._data[CONF_PERSON] = person
                self._found = list(sources)
                return await self.async_step_metrics()

        schema = vol.Schema(
            {
                vol.Required(CONF_MEMBER_NAME): TextSelector(),
                vol.Required(CONF_DEVICES): DeviceSelector(
                    DeviceSelectorConfig(integration=MOBILE_APP, multiple=True)
                ),
                vol.Optional(CONF_PERSON): EntitySelector(EntitySelectorConfig(domain="person")),
            }
        )
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(schema, user_input),
            errors=errors,
        )

    async def async_step_metrics(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if user_input is not None:
            excluded = _excluded(self._found, user_input.get(CONF_SHARED, []), set())
            return self.async_create_entry(
                title=self._data[CONF_MEMBER_NAME],
                data=self._data,
                options={CONF_EXCLUDED: excluded},
            )
        return self.async_show_form(
            step_id="metrics",
            data_schema=_shared_schema(self._found, set()),
            description_placeholders={"count": str(len(self._found))},
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return HouseholdHealthOptionsFlow()


class HouseholdHealthOptionsFlow(OptionsFlow):
    """Change which metrics a member shares."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        found = list(resolve_sources(self.hass, self.config_entry.data[CONF_DEVICES]))
        previous = set(self.config_entry.options.get(CONF_EXCLUDED, []))
        if user_input is not None:
            return self.async_create_entry(
                data={CONF_EXCLUDED: _excluded(found, user_input.get(CONF_SHARED, []), previous)}
            )
        return self.async_show_form(step_id="init", data_schema=_shared_schema(found, previous))
