"""Serving and registering the bundled Lovelace cards."""

from __future__ import annotations

import logging
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from custom_components.household_health import frontend
from custom_components.household_health.const import DOMAIN


async def test_bundle_is_shipped() -> None:
    """The built card must be committed inside the integration for HACS installs."""
    assert frontend.CARD_PATH.is_file()
    assert frontend.CARD_PATH.parent.name == "frontend"
    assert frontend.CARD_URL == "/household_health/household-health-card.js"
    assert "customElements" in frontend.CARD_PATH.read_text(encoding="utf-8")


async def test_skipped_without_frontend(
    hass: HomeAssistant, caplog: pytest.LogCaptureFixture
) -> None:
    assert "frontend" not in hass.config.components
    with caplog.at_level(logging.DEBUG, logger=frontend.__name__):
        assert await frontend.async_register_frontend(hass) is False
    assert frontend.DATA_REGISTERED not in hass.data
    assert caplog.messages == ["Frontend not loaded; not registering Household Health cards"]


async def test_skipped_without_http(hass: HomeAssistant) -> None:
    hass.config.components.add("frontend")
    hass.http = None
    assert await frontend.async_register_frontend(hass) is False


async def test_registers_once_with_versioned_url(hass: HomeAssistant) -> None:
    hass.config.components.add("frontend")
    hass.http = MagicMock(async_register_static_paths=AsyncMock())
    version = (await async_get_integration(hass, DOMAIN)).version

    with patch.object(frontend, "add_extra_js_url") as add_js:
        assert await frontend.async_register_frontend(hass) is True
        assert await frontend.async_register_frontend(hass) is True

    hass.http.async_register_static_paths.assert_awaited_once()
    (paths,) = hass.http.async_register_static_paths.await_args.args
    assert [(p.url_path, p.path, p.cache_headers) for p in paths] == [
        (frontend.CARD_URL, str(frontend.CARD_PATH), True)
    ]
    add_js.assert_called_once_with(hass, f"{frontend.CARD_URL}?v={version}")
    assert hass.data[frontend.DATA_REGISTERED] is True
