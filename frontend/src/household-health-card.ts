/** custom:household-health-card — everyone side by side. */

import { LitElement, css, html, nothing, svg, type TemplateResult } from "lit";

import { formatAge, formatMinutes, formatNumber, formatWeekday } from "./format";
import {
  discoverMembers,
  metricAttribute,
  metricValue,
  selectMembers,
  type Member,
} from "./members";
import { percent, progress, ringStroke } from "./rings";
import { fetchDailyTotals, lastDays } from "./stats";
import { cardStyles } from "./styles";
import type { HomeAssistant, LovelaceCardConfig } from "./types";

export interface Goals {
  steps: number;
  sleep: number;
  energy: number;
}

export interface HouseholdCardConfig extends LovelaceCardConfig {
  title?: string;
  members?: string[];
  goals?: Partial<Goals>;
  days?: number;
  show_chart?: boolean;
}

export const DEFAULT_GOALS: Goals = { steps: 10_000, sleep: 480, energy: 2_500 };
export const REFRESH_MS = 10 * 60_000;

interface RingSpec {
  metric: string;
  radius: number;
  goal: keyof Goals;
  label: string;
  color: string;
  format: (value: number | undefined) => string;
}

const RINGS: readonly RingSpec[] = [
  {
    metric: "steps",
    radius: 52,
    goal: "steps",
    label: "Steps",
    color: "var(--hh-steps)",
    format: formatNumber,
  },
  {
    metric: "sleep_duration",
    radius: 40,
    goal: "sleep",
    label: "Sleep",
    color: "var(--hh-sleep)",
    format: formatMinutes,
  },
  {
    metric: "total_energy",
    radius: 28,
    goal: "energy",
    label: "Energy",
    color: "var(--hh-energy)",
    format: (v) => (v === undefined ? "–" : `${formatNumber(v)} kcal`),
  },
];

const MEMBER_COLORS = [
  "var(--hh-member-1, #1e88e5)",
  "var(--hh-member-2, #e53935)",
  "var(--hh-member-3, #8e24aa)",
  "var(--hh-member-4, #00897b)",
];

export function validateConfig(config: unknown): HouseholdCardConfig {
  if (typeof config !== "object" || config === null) throw new Error("Invalid configuration");
  const cfg = config as HouseholdCardConfig;
  validateGoals(cfg.goals ?? {});
  validateDays(cfg.days ?? 7);
  return cfg;
}

function validateGoals(goals: Partial<Goals>): void {
  for (const [key, value] of Object.entries(goals)) {
    if (typeof value !== "number" || !(value > 0)) {
      throw new Error(`goals.${key} must be a positive number`);
    }
  }
}

function validateDays(days: number): void {
  if (!Number.isInteger(days) || days < 1 || days > 31) throw new Error("days must be 1-31");
}

export class HouseholdHealthCard extends LitElement {
  // Stryker disable all: Lit property options only affect attribute reflection
  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
    _daily: { state: true },
  };
  // Stryker restore all

  declare hass?: HomeAssistant;
  declare _config?: HouseholdCardConfig;
  declare _daily: { names: string[]; days: Date[]; series: number[][] } | undefined;
  private _fetchKey?: string;
  private _fetchedAt = 0;

  static getStubConfig(): HouseholdCardConfig {
    return { type: "custom:household-health-card" };
  }

  setConfig(config: unknown): void {
    this._config = validateConfig(config);
  }

  getCardSize(): number {
    return this._config?.show_chart === false ? 3 : 6;
  }

  get goals(): Goals {
    return { ...DEFAULT_GOALS, ...this._config?.goals };
  }

  get members(): Member[] {
    if (!this.hass || !this._config) return [];
    return selectMembers(discoverMembers(this.hass), this._config.members);
  }

  protected override updated(): void {
    void this.refreshChart();
  }

  /** Fetch daily steps when members or days change, otherwise at most every REFRESH_MS. */
  async refreshChart(now: number = Date.now()): Promise<void> {
    if (!this.hass || !this._config || this._config.show_chart === false) return;
    const sources = this.members.flatMap((m) =>
      m.entities.steps ? [{ name: m.name, id: m.entities.steps }] : [],
    );
    const ids = sources.map((s) => s.id);
    const dayCount = this._config.days ?? 7;
    const key = JSON.stringify([ids, dayCount]);
    if (key === this._fetchKey && now - this._fetchedAt < REFRESH_MS) return;
    this._fetchKey = key;
    this._fetchedAt = now;
    const days = lastDays(dayCount, new Date(now));
    try {
      const series = await fetchDailyTotals(this.hass, ids, days);
      this._daily = { names: sources.map((s) => s.name), days, series };
    } catch {
      this._daily = undefined;
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const hass = this.hass;
    if (!hass || !this._config) return nothing;
    const members = this.members;
    const body =
      members.length === 0
        ? html`<div class="empty">
            No household members yet. Add one under Settings → Devices & services → Household
            Health.
          </div>`
        : html`<div class="members">${members.map((m) => this.renderMember(hass, m))}</div>
            ${this.renderChart()}`;
    return html`<ha-card .header=${this._config.title ?? "Household Health"}>
      <div class="content">${body}</div>
    </ha-card>`;
  }

  private renderMember(hass: HomeAssistant, member: Member): TemplateResult {
    const goals = this.goals;
    const resting = metricValue(hass, member, "resting_heart_rate");
    return html`<div class="member">
      <div class="name">${member.name}</div>
      ${renderRings(hass, member, goals)}
      <ul class="legend">
        ${RINGS.map((r) => {
          const value = metricValue(hass, member, r.metric);
          const pct = percent(value, goals[r.goal]);
          return html`<li>
            <span class="dot" style="background:${r.color}"></span>${r.label}
            <b>${r.format(value)}</b
            >${pct === undefined ? nothing : html` <span class="muted">${pct}%</span>`}
          </li>`;
        })}
      </ul>
      ${resting === undefined ? nothing : html`<div class="muted">♥ ${formatNumber(resting)} bpm resting</div>`}
      ${renderStale(hass, member)}
    </div>`;
  }

  private renderChart(): TemplateResult | typeof nothing {
    const daily = this._daily;
    if (this._config?.show_chart === false || !daily || daily.names.length === 0) return nothing;
    return html`<div class="chart">
      <div class="chart-title">Steps per day</div>
      ${renderBars(daily.series, daily.days)}
      <div class="chart-legend">
        ${daily.names.map(
          (name, i) =>
            html`<span
              ><span
                class="dot"
                style="background:${MEMBER_COLORS[i % MEMBER_COLORS.length]}"
              ></span
              >${name}</span
            >`,
        )}
      </div>
    </div>`;
  }

  // Stryker disable all: styling is not behaviour
  static override styles = [
    cardStyles,
    css`
      .members {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 16px;
      }
      .member {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
      }
      .name {
        font-weight: 500;
        font-size: 1.1em;
      }
      .rings {
        width: 120px;
        height: 120px;
      }
      .legend {
        list-style: none;
        margin: 0;
        padding: 0;
        font-size: 0.9em;
      }
      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-right: 6px;
      }
      .chart {
        margin-top: 16px;
      }
      .chart-title {
        font-weight: 500;
        margin-bottom: 4px;
      }
      .chart svg {
        width: 100%;
        height: 140px;
      }
      .chart-legend {
        display: flex;
        gap: 12px;
        justify-content: center;
        font-size: 0.85em;
      }
    `,
  ];
  // Stryker restore all
}

function renderRings(hass: HomeAssistant, member: Member, goals: Goals): TemplateResult {
  return html`<svg class="rings" viewBox="0 0 120 120" role="img" aria-label="Activity rings">
    ${RINGS.map((r) => {
      const fraction = progress(metricValue(hass, member, r.metric), goals[r.goal]);
      const { circumference, offset } = ringStroke(r.radius, fraction);
      return svg`<circle cx="60" cy="60" r=${r.radius} fill="none" stroke="var(--hh-track)" stroke-width="10" />
        <circle class="ring" data-metric=${r.metric} cx="60" cy="60" r=${r.radius} fill="none"
          stroke=${r.color} stroke-width="10" stroke-linecap="round"
          stroke-dasharray=${circumference} stroke-dashoffset=${offset}
          transform="rotate(-90 60 60)" />`;
    })}
  </svg>`;
}

function renderStale(hass: HomeAssistant, member: Member): TemplateResult | typeof nothing {
  if (metricAttribute(hass, member, "steps", "stale") !== true) return nothing;
  const age = formatAge(metricAttribute(hass, member, "steps", "measured_at"), new Date());
  return html`<div class="warn">Last synced ${age ?? "a while ago"}</div>`;
}

const CHART_W = 300;
const CHART_H = 120;
const LABEL_H = 14;

export function renderBars(series: readonly number[][], days: readonly Date[]): TemplateResult {
  const max = Math.max(1, ...series.flat());
  const groupW = CHART_W / Math.max(days.length, 1);
  const barW = (groupW * 0.8) / Math.max(series.length, 1);
  const plotH = CHART_H - LABEL_H;
  return html`<svg
    viewBox="0 0 ${CHART_W} ${CHART_H}"
    preserveAspectRatio="none"
    role="img"
    aria-label="Steps per day"
  >
    ${series.map((values, m) =>
      values.map((value, d) => {
        const h = (value / max) * plotH;
        const x = d * groupW + groupW * 0.1 + m * barW;
        return svg`<rect class="bar" x=${x} y=${plotH - h} width=${barW * 0.9} height=${h}
          fill=${MEMBER_COLORS[m % MEMBER_COLORS.length]}><title>${formatNumber(value)}</title></rect>`;
      }),
    )}
    ${days.map(
      (day, d) =>
        svg`<text x=${d * groupW + groupW / 2} y=${CHART_H - 2} text-anchor="middle">${formatWeekday(day)}</text>`,
    )}
  </svg>`;
}
