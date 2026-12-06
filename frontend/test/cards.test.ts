import { afterEach, describe, expect, it, vi } from "vitest";

import { render } from "lit";

import {
  DEFAULT_GOALS,
  HouseholdHealthCard,
  REFRESH_MS,
  renderBars,
  validateConfig,
} from "../src/household-health-card";
import { registerCards } from "../src/index";
import { HouseholdHealthSleepCard } from "../src/sleep-card";
import type { HomeAssistant } from "../src/types";
import { fakeHass, header, mount, shadow } from "./helpers";

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function household(
  hass: HomeAssistant,
  config: Record<string, unknown> = {},
): Promise<HouseholdHealthCard> {
  const card = new HouseholdHealthCard();
  card.setConfig({ type: "custom:household-health-card", ...config });
  card.hass = hass;
  return mount(card);
}

function sleepCard(
  hass: HomeAssistant,
  config: Record<string, unknown> = {},
): Promise<HouseholdHealthSleepCard> {
  const card = new HouseholdHealthSleepCard();
  card.setConfig({ type: "custom:household-health-sleep-card", ...config });
  card.hass = hass;
  return mount(card);
}

const sam = [
  { metric: "steps", state: "5000", attributes: { stale: false } },
  { metric: "sleep_duration", state: "480" },
  { metric: "total_energy", state: "3000" },
  { metric: "resting_heart_rate", state: "52" },
];

/** Numeric attributes of every element matching `selector`. */
function attrs(root: ParentNode, selector: string, names: string[]): number[][] {
  return [...root.querySelectorAll(selector)].map((el) =>
    names.map((n) => Number(el.getAttribute(n))),
  );
}

describe("registerCards", () => {
  it("defines both elements on import, once, and lists them in the card picker", () => {
    expect(customElements.get("household-health-card")).toBe(HouseholdHealthCard);
    registerCards();
    expect(customElements.get("household-health-sleep-card")).toBe(HouseholdHealthSleepCard);
    expect(window.customCards?.map((c) => c.type)).toEqual([
      "household-health-card",
      "household-health-sleep-card",
    ]);
    expect(window.customCards?.every((c) => c.preview && c.name && c.description)).toBe(true);
  });
});

describe("household card config", () => {
  it("accepts defaults and valid goals", () => {
    expect(validateConfig({ type: "x" })).toEqual({ type: "x" });
    expect(validateConfig({ type: "x", goals: { steps: 8000 }, days: 31 }).days).toBe(31);
    expect(validateConfig({ type: "x", days: 1 }).days).toBe(1);
  });

  it.each([
    [null, "Invalid configuration"],
    ["x", "Invalid configuration"],
    [{ type: "x", goals: { steps: 0 } }, "goals.steps must be a positive number"],
    [{ type: "x", goals: { sleep: "8h" } }, "goals.sleep must be a positive number"],
    [{ type: "x", goals: { steps: "5000" } }, "goals.steps must be a positive number"],
    [{ type: "x", days: 0 }, "days must be 1-31"],
    [{ type: "x", days: 32 }, "days must be 1-31"],
    [{ type: "x", days: 2.5 }, "days must be 1-31"],
  ])("rejects %j", (config, message) => {
    expect(() => validateConfig(config)).toThrow(message);
  });

  it("has a stub config, size and merged goals", async () => {
    expect(HouseholdHealthCard.getStubConfig()).toEqual({ type: "custom:household-health-card" });
    const card = await household(fakeHass({}), { goals: { steps: 8000 }, show_chart: false });
    expect(card.goals).toEqual({ ...DEFAULT_GOALS, steps: 8000 });
    expect(card.getCardSize()).toBe(3);
    card.setConfig({ type: "custom:household-health-card" });
    expect(card.getCardSize()).toBe(6);
  });
});

describe("household card", () => {
  it("renders nothing without hass or config", async () => {
    const card = new HouseholdHealthCard();
    await mount(card);
    expect(shadow(card).querySelector("ha-card")).toBeNull();
    expect(card.members).toEqual([]);
  });

  it("explains how to add members when there are none", async () => {
    const card = await household(fakeHass({}));
    expect(shadow(card).querySelector(".empty")?.textContent).toContain("Add one under Settings");
    expect(header(card)).toBe("Household Health");
  });

  it("draws rings, values, percentages and resting heart rate per member", async () => {
    const card = await household(
      fakeHass({ Sam: sam, Alex: [{ metric: "steps", state: "unavailable" }] }),
      {
        title: "Family",
      },
    );
    const root = shadow(card);
    expect(header(card)).toBe("Family");
    const names = [...root.querySelectorAll(".name")].map((n) => n.textContent);
    expect(names).toEqual(["Alex", "Sam"]);

    const samEl = root.querySelectorAll(".member")[1] as HTMLElement;
    const text = samEl.textContent.replace(/\s+/g, " ");
    expect(text).toContain("Steps 5,000 50%");
    expect(text).toContain("Sleep 8h 0m 100%");
    expect(text).toContain("Energy 3,000 kcal 120%");
    expect(text).toContain("♥ 52 bpm resting");

    const rings = samEl.querySelectorAll("circle.ring");
    const offsets = [...rings].map((r) => Number(r.getAttribute("stroke-dashoffset")));
    const circ = (r: number) => 2 * Math.PI * r;
    expect(offsets[0]).toBeCloseTo(circ(52) / 2, 3); // steps 50%
    expect(offsets[1]).toBeCloseTo(0, 3); // sleep 100%
    expect(offsets[2]).toBeCloseTo(0, 3); // energy capped at 100%
    expect([...rings].map((r) => r.getAttribute("r"))).toEqual(["52", "40", "28"]);
    expect([...rings].map((r) => r.getAttribute("stroke"))).toEqual([
      "var(--hh-steps)",
      "var(--hh-sleep)",
      "var(--hh-energy)",
    ]);
    expect(samEl.querySelector(".warn")).toBeNull();

    const alexText = root.querySelectorAll(".member")[0]?.textContent.replace(/\s+/g, " ") ?? "";
    expect(alexText).toContain("Steps –");
    expect(alexText).not.toContain("%");
    expect(alexText).not.toContain("bpm");
    expect(
      [...(root.querySelectorAll(".member")[0]?.querySelectorAll("li b") ?? [])].map(
        (b) => b.textContent,
      ),
    ).toEqual(["–", "–", "–"]);
  });

  it("uses configured goals and member selection", async () => {
    const card = await household(fakeHass({ Sam: sam, Alex: sam }), {
      members: ["sam"],
      goals: { steps: 2500 },
    });
    const root = shadow(card);
    expect([...root.querySelectorAll(".name")].map((n) => n.textContent)).toEqual(["Sam"]);
    expect(root.textContent.replace(/\s+/g, " ")).toContain("Steps 5,000 200%");
  });

  it("warns when a member's phone hasn't synced", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-06T12:00:00Z"), toFake: ["Date"] });
    const stale = [
      {
        metric: "steps",
        state: "10",
        attributes: { stale: true, measured_at: "2026-12-06T05:00:00Z" },
      },
    ];
    const card = await household(
      fakeHass({ Sam: stale, Kim: [{ metric: "steps", state: "1", attributes: { stale: true } }] }),
    );
    const warnings = [...shadow(card).querySelectorAll(".warn")].map((w) => w.textContent.trim());
    expect(warnings).toEqual(["Last synced a while ago", "Last synced 7 h ago"]);
  });

  it("fetches and charts daily steps for members with a steps sensor", async () => {
    const callWS = vi.fn().mockResolvedValue({
      "sensor.sam_steps": [{ start: "2026-12-06T00:00:00Z", change: 8000 }],
      "sensor.alex_steps": [{ start: "2026-12-06T00:00:00Z", change: 4000 }],
    });
    vi.useFakeTimers({ now: new Date("2026-12-06T12:00:00Z"), toFake: ["Date"] });
    const hass = fakeHass(
      {
        Sam: sam,
        Alex: [{ metric: "steps", state: "1" }],
        Kim: [{ metric: "weight", state: "60" }],
      },
      callWS,
    );
    const card = await household(hass, { days: 2 });
    await vi.waitFor(() => {
      expect(shadow(card).querySelector(".chart")).not.toBeNull();
    });
    await card.updateComplete;
    const root = shadow(card);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(callWS.mock.calls[0]?.[0]).toMatchObject({
      statistic_ids: ["sensor.alex_steps", "sensor.sam_steps"],
      start_time: "2026-12-05T00:00:00.000Z",
    });
    const bars = [...root.querySelectorAll("rect.bar")];
    expect(bars).toHaveLength(4); // 2 days x 2 members
    const heights = bars.map((b) => Number(b.getAttribute("height")));
    // Alex then Sam, oldest day first; the tallest bar fills the plot (120 - 14).
    expect(heights).toEqual([0, 53, 0, 106]);
    expect([...root.querySelectorAll(".chart text")].map((t) => t.textContent)).toEqual([
      "Sat",
      "Sun",
    ]);
    expect(
      [...root.querySelectorAll(".chart-legend > span")].map((e) => e.textContent.trim()),
    ).toEqual(["Alex", "Sam"]);
    expect(bars[3]?.querySelector("title")?.textContent).toBe("8,000");

    // 2 days -> 150-wide groups; 2 members -> 60-wide slots, bars 90% of that.
    expect(attrs(root, "rect.bar", ["x", "y", "width"])).toEqual([
      [15, 106, 54],
      [165, 53, 54],
      [75, 106, 54],
      [225, 0, 54],
    ]);
    expect(bars.map((b) => b.getAttribute("fill"))).toEqual([
      "var(--hh-member-1, #1e88e5)",
      "var(--hh-member-1, #1e88e5)",
      "var(--hh-member-2, #e53935)",
      "var(--hh-member-2, #e53935)",
    ]);
    expect(attrs(root, ".chart text", ["x", "y"])).toEqual([
      [75, 118],
      [225, 118],
    ]);
    expect(
      [...root.querySelectorAll<HTMLElement>(".chart-legend .dot")].map((d) =>
        d.getAttribute("style"),
      ),
    ).toEqual(["background:var(--hh-member-1, #1e88e5)", "background:var(--hh-member-2, #e53935)"]);
  });

  it("cycles through four member colours", () => {
    const el = document.createElement("div");
    render(renderBars([[1], [1], [1], [1], [1]], [new Date("2026-12-06T00:00:00Z")]), el);
    expect([...el.querySelectorAll("rect.bar")].map((b) => b.getAttribute("fill"))).toEqual([
      "var(--hh-member-1, #1e88e5)",
      "var(--hh-member-2, #e53935)",
      "var(--hh-member-3, #8e24aa)",
      "var(--hh-member-4, #00897b)",
      "var(--hh-member-1, #1e88e5)",
    ]);
  });

  it("refreshes at most every REFRESH_MS unless members change", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-06T12:00:00Z"), toFake: ["Date"] });
    const callWS = vi.fn().mockResolvedValue({});
    // Taken before mounting: vi.waitFor advances fake clocks while polling.
    const start = Date.now();
    const card = await household(fakeHass({ Sam: sam }, callWS));
    await vi.waitFor(() => {
      expect(callWS).toHaveBeenCalledTimes(1);
    });
    expect(REFRESH_MS).toBe(10 * 60 * 1000);
    await card.refreshChart(start + REFRESH_MS - 1);
    expect(callWS).toHaveBeenCalledTimes(1);
    await card.refreshChart(start + REFRESH_MS);
    expect(callWS).toHaveBeenCalledTimes(2);
    card.hass = fakeHass({ Sam: sam, Alex: sam }, callWS);
    await card.updateComplete;
    await vi.waitFor(() => {
      expect(callWS).toHaveBeenCalledTimes(3);
    });
  });

  it("refetches when the number of days changes", async () => {
    const callWS = vi.fn().mockResolvedValue({});
    const card = await household(fakeHass({ Sam: sam }, callWS), { days: 7 });
    await vi.waitFor(() => {
      expect(callWS).toHaveBeenCalledTimes(1);
    });
    card.setConfig({ type: "custom:household-health-card", days: 3 });
    await vi.waitFor(() => {
      expect(callWS).toHaveBeenCalledTimes(2);
    });
  });

  it("drops the chart when it is switched off or a refresh fails", async () => {
    const callWS = vi
      .fn()
      .mockResolvedValueOnce({ "sensor.sam_steps": [] })
      .mockRejectedValueOnce(new Error("recorder gone"));
    const card = await household(fakeHass({ Sam: sam }, callWS));
    await vi.waitFor(() => {
      expect(shadow(card).querySelector(".chart")).not.toBeNull();
    });
    card.setConfig({ type: "custom:household-health-card", show_chart: false });
    await card.updateComplete;
    expect(shadow(card).querySelector(".chart")).toBeNull();

    card.setConfig({ type: "custom:household-health-card" });
    await card.updateComplete;
    expect(shadow(card).querySelector(".chart")).not.toBeNull();
    await card.refreshChart(Date.now() + REFRESH_MS * 2);
    await card.updateComplete;
    expect(card._daily).toBeUndefined();
    expect(shadow(card).querySelector(".chart")).toBeNull();
  });

  it("hides the chart when disabled, empty or failing", async () => {
    const callWS = vi.fn().mockRejectedValue(new Error("no recorder"));
    const off = await household(fakeHass({ Sam: sam }, callWS), { show_chart: false });
    await off.refreshChart();
    expect(callWS).not.toHaveBeenCalled();
    expect(shadow(off).querySelector(".chart")).toBeNull();

    const failing = await household(fakeHass({ Sam: sam }, callWS));
    await vi.waitFor(() => {
      expect(callWS).toHaveBeenCalled();
    });
    await failing.updateComplete;
    expect(failing._daily).toBeUndefined();
    expect(shadow(failing).querySelector(".chart")).toBeNull();

    const noSteps = await household(fakeHass({ Kim: [{ metric: "weight", state: "60" }] }));
    await noSteps.refreshChart(Date.now() + REFRESH_MS * 2);
    await noSteps.updateComplete;
    expect(shadow(noSteps).querySelector(".chart")).toBeNull();
  });

  it("does nothing on refresh without hass", async () => {
    const card = new HouseholdHealthCard();
    await card.refreshChart();
    expect(card._daily).toBeUndefined();
  });
});

describe("sleep card", () => {
  const stages = [
    { stage: "light", start: "2026-12-05T23:00:00Z", end: "2026-12-06T01:00:00Z" },
    { stage: "deep", start: "2026-12-06T01:00:00Z", end: "2026-12-06T02:00:00Z" },
    { stage: "rem", start: "2026-12-06T02:00:00Z", end: "2026-12-06T02:00:30Z" },
  ];

  it("has a stub config and size, and rejects bad config", () => {
    expect(HouseholdHealthSleepCard.getStubConfig()).toEqual({
      type: "custom:household-health-sleep-card",
    });
    const card = new HouseholdHealthSleepCard();
    expect(card.getCardSize()).toBe(4);
    expect(card.member).toBeUndefined();
    expect(() => {
      card.setConfig(null);
    }).toThrow("Invalid configuration");
    expect(() => {
      card.setConfig("x");
    }).toThrow("Invalid configuration");
  });

  it("renders nothing without hass", async () => {
    const card = new HouseholdHealthSleepCard();
    card.setConfig({ type: "x" });
    await mount(card);
    expect(shadow(card).querySelector("ha-card")).toBeNull();
  });

  it("draws the timeline, axis and per-stage totals", async () => {
    const hass = fakeHass({
      Sam: [{ metric: "sleep_duration", state: "180", attributes: { stages } }],
      Alex: [{ metric: "sleep_duration", state: "1" }],
    });
    const card = await sleepCard(hass, { member: "Sam" });
    const root = shadow(card);
    expect(header(card)).toBe("Sam's sleep");
    expect(root.querySelector(".total")?.textContent.replace(/\s+/g, " ").trim()).toBe(
      "3h 0m asleep",
    );

    const segments = [...root.querySelectorAll("rect.segment")];
    expect(segments.map((s) => s.getAttribute("data-stage"))).toEqual(["light", "deep", "rem"]);
    const xs = segments.map((s) => Number(s.getAttribute("x")));
    const widths = segments.map((s) => Number(s.getAttribute("width")));
    expect(xs[0]).toBe(44);
    expect(widths[0]).toBeCloseTo((120 / 180.5) * 256, 3);
    expect(widths[2]).toBeCloseTo((0.5 / 180.5) * 256, 3); // 30 s still drawn
    expect(segments.map((s) => Number(s.getAttribute("y")))).toEqual([47, 69, 25]);
    expect(segments[1]?.querySelector("title")?.textContent).toBe("Deep 01:00–02:00");
    const px = (minutes: number) => 44 + (minutes / 180.5) * 256;
    const geometry = attrs(root, "rect.segment", ["x", "y", "height"]);
    geometry.forEach(([x, y, height], i) => {
      expect(x).toBeCloseTo(px([0, 120, 180][i] ?? Number.NaN), 6);
      expect([y, height]).toEqual([[47, 69, 25][i], 16]);
    });
    expect(segments.map((s) => s.getAttribute("fill"))).toEqual([
      "var(--hh-stage-light, #5c6bc0)",
      "var(--hh-stage-deep, #283593)",
      "var(--hh-stage-rem, #29b6f6)",
    ]);
    expect(root.querySelector("svg.hypnogram")?.getAttribute("viewBox")).toBe("0 0 300 104");
    expect(attrs(root, "svg text:not(.axis)", ["x", "y"])).toEqual([
      [0, 14],
      [0, 36],
      [0, 58],
      [0, 80],
    ]);
    expect(attrs(root, "text.axis", ["x", "y"])).toEqual([
      [44, 101],
      [300, 101],
    ]);
    expect([...root.querySelectorAll(".totals .dot")].map((d) => d.getAttribute("style"))).toEqual([
      "background:var(--hh-stage-awake, #ef6c00)",
      "background:var(--hh-stage-rem, #29b6f6)",
      "background:var(--hh-stage-light, #5c6bc0)",
      "background:var(--hh-stage-deep, #283593)",
    ]);

    expect([...root.querySelectorAll("text.axis")].map((t) => t.textContent)).toEqual([
      "23:00",
      "02:00",
    ]);
    expect([...root.querySelectorAll("svg text:not(.axis)")].map((t) => t.textContent)).toEqual([
      "Awake",
      "REM",
      "Light",
      "Deep",
    ]);
    expect(root.querySelector(".totals")?.textContent.replace(/\s+/g, " ").trim()).toBe(
      "Awake 0m REM 1m Light 2h 0m Deep 1h 0m",
    );
  });

  it("keeps a minimum width for very short stages", async () => {
    const short = [
      { stage: "light", start: "2026-12-06T00:00:00Z", end: "2026-12-06T10:00:00Z" },
      { stage: "rem", start: "2026-12-06T10:00:00Z", end: "2026-12-06T10:00:01Z" },
    ];
    const card = await sleepCard(
      fakeHass({ Sam: [{ metric: "sleep_duration", state: "1", attributes: { stages: short } }] }),
    );
    const widths = [...shadow(card).querySelectorAll("rect.segment")].map((s) =>
      Number(s.getAttribute("width")),
    );
    expect(widths[1]).toBe(0.5);
  });

  it("defaults to the first member and handles missing stage data", async () => {
    const hass = fakeHass({
      Zed: [{ metric: "sleep_duration", state: "420" }],
      Amy: [{ metric: "steps", state: "1" }],
    });
    const card = await sleepCard(hass, { title: "Last night" });
    const root = shadow(card);
    expect(header(card)).toBe("Last night");
    expect(root.querySelector(".total")?.textContent).toContain("–");
    expect(root.querySelector(".empty")?.textContent).toContain("No sleep stage data");
  });

  it("explains missing members", async () => {
    const none = await sleepCard(fakeHass({}));
    expect(header(none)).toBe("Sleep");
    expect(shadow(none).querySelector(".empty")?.textContent.trim()).toBe(
      "No household members yet.",
    );
    const named = await sleepCard(fakeHass({ Sam: sam }), { member: "Pat" });
    expect(shadow(named).querySelector(".empty")?.textContent.trim()).toBe(
      'No Household Health member called "Pat".',
    );
  });
});
