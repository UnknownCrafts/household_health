import { css } from "lit";

/** Shared look; colours follow the HA theme with overridable fallbacks. */
export const cardStyles = css`
  :host {
    --hh-steps: var(--hh-steps-color, #43a047);
    --hh-sleep: var(--hh-sleep-color, #5c6bc0);
    --hh-energy: var(--hh-energy-color, #fb8c00);
    --hh-track: var(--divider-color, rgba(127, 127, 127, 0.2));
    --hh-muted: var(--secondary-text-color, #727272);
  }
  .content {
    padding: 0 16px 16px;
  }
  .empty,
  .muted {
    color: var(--hh-muted);
    font-size: 0.9em;
  }
  .warn {
    color: var(--warning-color, #ffa600);
  }
  svg text {
    fill: var(--hh-muted);
    font-size: 10px;
  }
`;
