"""Tell restored source states apart from live device reports."""

from __future__ import annotations

from datetime import UTC, datetime

from homeassistant.core import CoreState, HomeAssistant, State, callback
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from .const import DOMAIN

DATA_LIVE_SINCE = f"{DOMAIN}_live_since"
_ALWAYS = datetime.min.replace(tzinfo=UTC)
_NEVER = datetime.max.replace(tzinfo=UTC)


@callback
def async_track_startup(hass: HomeAssistant) -> None:
    """Record when source sensors start carrying live device reports.

    While Home Assistant starts, mobile_app restores each sensor's last value
    and stamps it with the restore time, so an hours-old watch reading looks
    brand new. Reports before startup finished are therefore restored ones.
    Loaded after startup (new install), there's no way to tell: trust them all.
    """
    if hass.state is CoreState.running:
        hass.data[DATA_LIVE_SINCE] = _ALWAYS
        return
    hass.data[DATA_LIVE_SINCE] = _NEVER

    @callback
    def _started(_hass: HomeAssistant) -> None:
        hass.data[DATA_LIVE_SINCE] = dt_util.utcnow()

    async_at_started(hass, _started)


def reported_live(hass: HomeAssistant, state: State) -> bool:
    """Whether the device itself sent this state (not restored at startup)."""
    return state.last_reported > hass.data[DATA_LIVE_SINCE]
