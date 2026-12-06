"""Serve the bundled Lovelace cards and load them in the frontend."""

from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

CARD_URL = f"/{DOMAIN}/household-health-card.js"
CARD_PATH = Path(__file__).parent / "frontend" / "household-health-card.js"
DATA_REGISTERED = f"{DOMAIN}_frontend_registered"


async def async_register_frontend(hass: HomeAssistant) -> bool:
    """Serve the card bundle and ask the frontend to load it (once).

    Static files are served with long cache headers (the default); the
    version query string busts browser caches after an update.
    Returns False when there is no web frontend (e.g. tests, headless).
    """
    if hass.data.get(DATA_REGISTERED):
        return True
    if hass.http is None or "frontend" not in hass.config.components:
        _LOGGER.debug("Frontend not loaded; not registering Household Health cards")
        return False
    integration = await async_get_integration(hass, DOMAIN)
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(CARD_PATH))])
    add_extra_js_url(hass, f"{CARD_URL}?v={integration.version}")
    hass.data[DATA_REGISTERED] = True
    return True
