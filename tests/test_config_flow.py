"""Config and options flow tests."""

from __future__ import annotations

from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.household_health.const import (
    CONF_DEVICES,
    CONF_EXCLUDED,
    CONF_MEMBER_NAME,
    DOMAIN,
)

from .conftest import Phone, add_phone


async def test_happy_path(hass: HomeAssistant, phone: Phone) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
    )
    assert result["step_id"] == "metrics"
    assert result["description_placeholders"] == {"count": "31"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": ["steps", "heart_rate"]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Sam"
    excluded = result["options"][CONF_EXCLUDED]
    assert "weight" in excluded
    assert "steps" not in excluded
    await hass.async_block_till_done()
    assert hass.states.get("sensor.sam_steps") is not None
    assert hass.states.get("sensor.sam_weight") is None


async def test_no_health_sensors(hass: HomeAssistant) -> None:
    bare = add_phone(hass, sensors={})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [bare.device_id]}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "no_health_sensors"}


async def test_duplicate_name_aborts(hass: HomeAssistant, phone: Phone) -> None:
    for expected in (FlowResultType.FORM, FlowResultType.ABORT):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
        )
        assert result["type"] is expected
        if expected is FlowResultType.FORM:
            await hass.config_entries.flow.async_configure(
                result["flow_id"], {"shared_metrics": ["steps"]}
            )


async def test_options_keep_absent_exclusions(hass: HomeAssistant) -> None:
    phone = add_phone(
        hass,
        sensors={"daily_steps": "health_connect_steps", "heart_rate": "health_connect_heart_rate"},
    )
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_MEMBER_NAME: "Sam", CONF_DEVICES: [phone.device_id]}
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"shared_metrics": ["steps"]}
    )
    entry = result["result"]
    # "weight" was excluded earlier on another phone setup; must survive.
    hass.config_entries.async_update_entry(entry, options={CONF_EXCLUDED: ["heart_rate", "weight"]})
    await hass.async_block_till_done()

    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"shared_metrics": ["steps", "heart_rate"]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options[CONF_EXCLUDED] == ["weight"]
