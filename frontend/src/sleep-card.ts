/** custom:household-health-sleep-card — last night's sleep stages. */

import { LitElement, css, html, nothing, svg, type TemplateResult } from "lit";

import { formatClock, formatMinutes } from "./format";
import {
  STAGE_GROUPS,
  groupMinutes,
  isNonEmpty,
  layoutSegments,
  nightBounds,
  parseStages,
  type NonEmpty,
  type Stage,
  type StageGroup,
} from "./hypnogram";
import {
  discoverMembers,
  metricAttribute,
  metricValue,
  selectMembers,
  type Member,
} from "./members";
import { cardStyles } from "./styles";
import type { HomeAssistant, LovelaceCardConfig } from "./types";

export interface SleepCardConfig extends LovelaceCardConfig {
  title?: string;
  member?: string;
}

export const STAGE_LABELS: Record<StageGroup, string> = {
  awake: "Awake",
  rem: "REM",
  light: "Light",
  deep: "Deep",
};

const STAGE_COLORS: Record<StageGroup, string> = {
  awake: "var(--hh-stage-awake, #ef6c00)",
  rem: "var(--hh-stage-rem, #29b6f6)",
  light: "var(--hh-stage-light, #5c6bc0)",
  deep: "var(--hh-stage-deep, #283593)",
};

const LABEL_W = 44;
const PLOT_W = 256;
const ROW_H = 22;
const AXIS_H = 16;

export class HouseholdHealthSleepCard extends LitElement {
  // Stryker disable next-line all: Lit property options only affect attribute reflection
  static override properties = { hass: { attribute: false }, _config: { state: true } };

  declare hass?: HomeAssistant;
  declare _config?: SleepCardConfig;

  static getStubConfig(): SleepCardConfig {
    return { type: "custom:household-health-sleep-card" };
  }

  setConfig(config: unknown): void {
    if (typeof config !== "object" || config === null) throw new Error("Invalid configuration");
    this._config = config as SleepCardConfig;
  }

  getCardSize(): number {
    return 4;
  }

  get member(): Member | undefined {
    if (!this.hass || !this._config) return undefined;
    const names = this._config.member ? [this._config.member] : undefined;
    return selectMembers(discoverMembers(this.hass), names)[0];
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.hass || !this._config) return nothing;
    const member = this.member;
    const title = this._config.title ?? (member ? `${member.name}'s sleep` : "Sleep");
    return html`<ha-card .header=${title}>
      <div class="content">
        ${member ? this.renderSleep(this.hass, member) : this.renderMissing()}
      </div>
    </ha-card>`;
  }

  private renderMissing(): TemplateResult {
    const who = this._config?.member;
    return html`<div class="empty">
      ${who ? `No Household Health member called "${who}".` : "No household members yet."}
    </div>`;
  }

  private renderSleep(hass: HomeAssistant, member: Member): TemplateResult {
    const stages = parseStages(metricAttribute(hass, member, "sleep_duration", "stages"));
    const total = metricValue(hass, member, "sleep_duration");
    const summary = html`<div class="total">
      ${formatMinutes(total)} <span class="muted">asleep</span>
    </div>`;
    if (!isNonEmpty(stages)) {
      return html`${summary}
        <div class="empty">No sleep stage data for the last night.</div>`;
    }
    const minutes = groupMinutes(stages);
    return html`${summary}${renderHypnogram(stages)}
      <ul class="totals">
        ${STAGE_GROUPS.map(
          (g) =>
            html`<li>
              <span class="dot" style="background:${STAGE_COLORS[g]}"></span>${STAGE_LABELS[g]}
              <b>${formatMinutes(minutes[g])}</b>
            </li>`,
        )}
      </ul>`;
  }

  // Stryker disable all: styling is not behaviour
  static override styles = [
    cardStyles,
    css`
      .total {
        font-size: 1.6em;
        font-weight: 500;
        margin-bottom: 8px;
      }
      .total .muted {
        font-size: 0.6em;
      }
      .hypnogram {
        width: 100%;
        height: ${4 * ROW_H + AXIS_H}px;
      }
      .totals {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        list-style: none;
        margin: 8px 0 0;
        padding: 0;
        font-size: 0.9em;
      }
      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 2px;
        margin-right: 6px;
      }
    `,
  ];
  // Stryker restore all
}

export function renderHypnogram(stages: NonEmpty<Stage>): TemplateResult {
  const segments = layoutSegments(stages, PLOT_W);
  const { start, end } = nightBounds(stages);
  const height = STAGE_GROUPS.length * ROW_H + AXIS_H;
  const endLabel = formatClock(end);
  return html`<svg
    class="hypnogram"
    viewBox="0 0 ${LABEL_W + PLOT_W} ${height}"
    preserveAspectRatio="none"
    role="img"
    aria-label="Sleep stages"
  >
    ${STAGE_GROUPS.map(
      (g, row) => svg`<text x="0" y=${row * ROW_H + ROW_H / 2 + 3}>${STAGE_LABELS[g]}</text>`,
    )}
    ${segments.map(
      (
        s,
      ) => svg`<rect class="segment" data-stage=${s.group} x=${LABEL_W + s.x} y=${s.row * ROW_H + 3}
        width=${Math.max(s.width, 0.5)} height=${ROW_H - 6} rx="2" fill=${STAGE_COLORS[s.group]}>
        <title>${STAGE_LABELS[s.group]} ${formatClock(s.start)}–${formatClock(s.end)}</title></rect>`,
    )}
    <text class="axis" x=${LABEL_W} y=${height - 3}>${formatClock(start)}</text>
    <text class="axis" x=${LABEL_W + PLOT_W} y=${height - 3} text-anchor="end">${endLabel}</text>
  </svg>`;
}
