import { describe, expect, it, vi } from "vitest";

import { formatAge, formatClock, formatMinutes, formatNumber, formatWeekday } from "../src/format";
import {
  groupMinutes,
  isNonEmpty,
  layoutSegments,
  nightBounds,
  parseStages,
  type Stage,
} from "../src/hypnogram";
import { discoverMembers, metricAttribute, metricValue, selectMembers } from "../src/members";
import { percent, progress, ringStroke } from "../src/rings";
import { dayKey, fetchDailyTotals, lastDays, toDailySeries } from "../src/stats";
import { fakeHass } from "./helpers";

describe("members", () => {
  it("groups household_health sensors by device and sorts by name", () => {
    const hass = fakeHass({
      Zoe: [{ metric: "steps", state: "1" }],
      Alex: [
        { metric: "steps", state: "2" },
        { metric: "weight", state: "70" },
      ],
    });
    const members = discoverMembers(hass);
    expect(members.map((m) => m.name)).toEqual(["Alex", "Zoe"]);
    expect(members[0]?.entities).toEqual({
      steps: "sensor.alex_steps",
      weight: "sensor.alex_weight",
    });
    expect(members[0]?.deviceId).toBe("dev_alex");
  });

  it("ignores other platforms, deviceless entities and sensors without a metric", () => {
    const hass = fakeHass({ Sam: [{ metric: "steps", state: "1" }] });
    hass.entities["sensor.other"] = {
      entity_id: "sensor.other",
      device_id: "dev_sam",
      platform: "mobile_app",
      translation_key: "weight",
    };
    hass.entities["sensor.nodev"] = {
      entity_id: "sensor.nodev",
      platform: "household_health",
      translation_key: "weight",
    };
    hass.entities["sensor.nometric"] = {
      entity_id: "sensor.nometric",
      device_id: "dev_sam",
      platform: "household_health",
      translation_key: null,
    };
    hass.entities["sensor.undef"] = undefined;
    expect(discoverMembers(hass)).toEqual([
      { deviceId: "dev_sam", name: "Sam", entities: { steps: "sensor.sam_steps" } },
    ]);
  });

  it("finds sensors without a state (unavailable or not yet loaded)", () => {
    const hass = fakeHass({ Sam: [{ metric: "steps", state: "1" }] });
    hass.states["sensor.sam_steps"] = undefined;
    expect(discoverMembers(hass)[0]?.entities).toEqual({ steps: "sensor.sam_steps" });
  });

  it("prefers the user's device name and falls back to the device id", () => {
    const hass = fakeHass({
      Sam: [{ metric: "steps", state: "1" }],
      Kim: [{ metric: "steps", state: "1" }],
    });
    hass.devices.dev_sam = { id: "dev_sam", name: "Sam", name_by_user: "Samuel" };
    hass.devices.dev_kim = undefined;
    expect(discoverMembers(hass).map((m) => m.name)).toEqual(["dev_kim", "Samuel"]);
    hass.devices.dev_kim = { id: "dev_kim", name: null };
    expect(discoverMembers(hass).map((m) => m.name)).toContain("dev_kim");
  });

  it("selects and orders members by configured names, case-insensitively", () => {
    const members = discoverMembers(
      fakeHass({ Alex: [{ metric: "steps", state: "1" }], Sam: [{ metric: "steps", state: "1" }] }),
    );
    expect(selectMembers(members)).toBe(members);
    expect(selectMembers(members, [])).toBe(members);
    expect(selectMembers(members, ["sam", "ALEX", "nobody"]).map((m) => m.name)).toEqual([
      "Sam",
      "Alex",
    ]);
  });

  it("reads numeric values and attributes", () => {
    const hass = fakeHass({
      Sam: [
        { metric: "steps", state: "1234.5", attributes: { stale: true } },
        { metric: "weight", state: "unavailable" },
        { metric: "height", state: "" },
      ],
    });
    const [sam] = discoverMembers(hass);
    if (!sam) throw new Error("no member");
    expect(metricValue(hass, sam, "steps")).toBe(1234.5);
    expect(metricValue(hass, sam, "weight")).toBeUndefined();
    expect(metricValue(hass, sam, "height")).toBeUndefined();
    expect(metricValue(hass, sam, "missing")).toBeUndefined();
    expect(metricAttribute(hass, sam, "steps", "stale")).toBe(true);
    expect(metricAttribute(hass, sam, "missing", "stale")).toBeUndefined();
    hass.states["sensor.sam_steps"] = undefined;
    expect(metricValue(hass, sam, "steps")).toBeUndefined();
  });
});

describe("rings", () => {
  it("clamps progress and handles missing values or goals", () => {
    expect(progress(5000, 10000)).toBe(0.5);
    expect(progress(15000, 10000)).toBe(1);
    expect(progress(-5, 10)).toBe(0);
    expect(progress(undefined, 10)).toBe(0);
    expect(progress(5, 0)).toBe(0);
    expect(progress(5, Number.NaN)).toBe(0);
  });

  it("rounds percentages without clamping", () => {
    expect(percent(13000, 10000)).toBe(130);
    expect(percent(3333, 10000)).toBe(33);
    expect(percent(undefined, 10000)).toBeUndefined();
    expect(percent(5, 0)).toBeUndefined();
  });

  it("computes the dash offset for a fraction of the circle", () => {
    const { circumference, offset } = ringStroke(10, 0.25);
    expect(circumference).toBeCloseTo(62.832, 3);
    expect(offset).toBeCloseTo(47.124, 3);
    expect(ringStroke(10, 1).offset).toBe(0);
  });
});

describe("hypnogram", () => {
  const raw = [
    { stage: "deep", start: "2026-12-06T01:00:00Z", end: "2026-12-06T02:00:00Z" },
    { stage: "light", start: "2026-12-05T23:00:00Z", end: "2026-12-06T01:00:00Z" },
    { stage: "rem", start: "2026-12-06T02:00:00Z", end: "2026-12-06T02:30:00Z" },
    { stage: "awake_in_bed", start: "2026-12-06T02:30:00Z", end: "2026-12-06T03:00:00Z" },
  ];

  it("parses, maps stage groups and sorts by start", () => {
    const stages = parseStages(raw);
    expect(stages.map((s) => [s.stage, s.group])).toEqual([
      ["light", "light"],
      ["deep", "deep"],
      ["rem", "rem"],
      ["awake_in_bed", "awake"],
    ]);
    expect(stages[0]?.start.toISOString()).toBe("2026-12-05T23:00:00.000Z");
  });

  it("maps every Health Connect stage name", () => {
    const names = [
      "awake",
      "awake_in_bed",
      "out_of_bed",
      "rem",
      "light",
      "sleeping",
      "unknown",
      "deep",
    ];
    const groups = parseStages(
      names.map((stage, i) => ({
        stage,
        start: `2026-12-06T0${i}:00:00Z`,
        end: `2026-12-06T0${i}:30:00Z`,
      })),
    ).map((s) => s.group);
    expect(groups).toEqual(["awake", "awake", "awake", "rem", "light", "light", "light", "deep"]);
  });

  it("drops malformed entries", () => {
    expect(parseStages("nope")).toEqual([]);
    expect(parseStages(undefined)).toEqual([]);
    const ok = { stage: "deep", start: "2026-12-06T01:00:00Z", end: "2026-12-06T02:00:00Z" };
    expect(
      parseStages([
        null,
        "x",
        { ...ok, stage: "napping" },
        { ...ok, stage: 3 },
        { ...ok, start: "garbage" },
        { ...ok, end: 12 },
        { ...ok, end: ok.start },
        { ...ok, end: "2026-12-06T00:59:00Z" },
        ok,
      ]),
    ).toHaveLength(1);
  });

  function nonEmpty(stages: Stage[]) {
    if (!isNonEmpty(stages)) throw new Error("expected stages");
    return stages;
  }

  it("knows when there are stages", () => {
    expect(isNonEmpty([])).toBe(false);
    expect(isNonEmpty([1])).toBe(true);
  });

  it("lays segments out across the whole night", () => {
    const segments = layoutSegments(nonEmpty(parseStages(raw)), 240);
    // 23:00 -> 03:00 is 4 h; 240 units => 1 unit per minute.
    expect(segments.map((s) => [s.group, s.row, s.x, s.width])).toEqual([
      ["light", 2, 0, 120],
      ["deep", 3, 120, 60],
      ["rem", 1, 180, 30],
      ["awake", 0, 210, 30],
    ]);
  });

  it("uses the latest end, not the last start, for the span", () => {
    const stages = parseStages([
      { stage: "light", start: "2026-12-06T00:00:00Z", end: "2026-12-06T04:00:00Z" },
      { stage: "rem", start: "2026-12-06T01:00:00Z", end: "2026-12-06T02:00:00Z" },
    ]);
    expect(layoutSegments(nonEmpty(stages), 240).map((s) => s.width)).toEqual([240, 60]);
    expect(nightBounds(nonEmpty(stages)).end.toISOString()).toBe("2026-12-06T04:00:00.000Z");
  });

  it("totals minutes per group", () => {
    expect(groupMinutes(parseStages(raw))).toEqual({ awake: 30, rem: 30, light: 120, deep: 60 });
    expect(groupMinutes([])).toEqual({ awake: 0, rem: 0, light: 0, deep: 0 });
  });
});

describe("stats", () => {
  const now = new Date("2026-12-02T15:30:00Z");

  it("builds zero-padded local day keys", () => {
    expect(dayKey(new Date("2026-03-04T12:00:00Z"))).toBe("2026-03-04");
    expect(dayKey(new Date("2026-11-25T12:00:00Z"))).toBe("2026-11-25");
  });

  it("lists the last N days oldest first, across month ends", () => {
    expect(lastDays(3, now).map(dayKey)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(lastDays(1, now).map((d) => d.toISOString())).toEqual(["2026-12-02T00:00:00.000Z"]);
  });

  it("maps statistics rows onto days, filling gaps with 0", () => {
    const days = lastDays(3, now);
    const series = toDailySeries(
      {
        "sensor.a": [
          { start: Date.parse("2026-11-30T00:00:00Z"), change: 100 },
          { start: "2026-12-02T00:00:00Z", change: null },
        ],
        "sensor.b": [
          { start: "2026-12-01T00:00:00Z", change: 50 },
          { start: "2026-12-02T00:00:00Z" },
        ],
      },
      ["sensor.a", "sensor.b", "sensor.c"],
      days,
    );
    expect(series).toEqual([
      [100, 0, 0],
      [0, 50, 0],
      [0, 0, 0],
    ]);
  });

  it("asks the recorder for daily change statistics", async () => {
    const callWS = vi
      .fn()
      .mockResolvedValue({ "sensor.a": [{ start: "2026-12-02T00:00:00Z", change: 7 }] });
    const hass = { ...fakeHass({}), callWS };
    const days = lastDays(2, now);
    expect(await fetchDailyTotals(hass, ["sensor.a"], days)).toEqual([[0, 7]]);
    expect(callWS).toHaveBeenCalledWith({
      type: "recorder/statistics_during_period",
      start_time: "2026-12-01T00:00:00.000Z",
      statistic_ids: ["sensor.a"],
      period: "day",
      types: ["change"],
    });
  });

  it("skips the request when there is nothing to ask for", async () => {
    const callWS = vi.fn();
    const hass = { ...fakeHass({}), callWS };
    expect(await fetchDailyTotals(hass, [], lastDays(2, now))).toEqual([]);
    expect(await fetchDailyTotals(hass, ["sensor.a"], [])).toEqual([[]]);
    expect(callWS).not.toHaveBeenCalled();
  });
});

describe("format", () => {
  it("formats minutes as hours and minutes", () => {
    expect(formatMinutes(437)).toBe("7h 17m");
    expect(formatMinutes(60)).toBe("1h 0m");
    expect(formatMinutes(45.4)).toBe("45m");
    expect(formatMinutes(59.6)).toBe("1h 0m");
    expect(formatMinutes(undefined)).toBe("–");
  });

  it("formats numbers with thousands separators", () => {
    expect(formatNumber(12345.6)).toBe("12,346");
    expect(formatNumber(undefined)).toBe("–");
  });

  it("describes ages", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    expect(formatAge("2026-12-06T11:59:30Z", now)).toBe("just now");
    expect(formatAge("2026-12-06T12:05:00Z", now)).toBe("just now");
    expect(formatAge("2026-12-06T11:59:00Z", now)).toBe("1 min ago");
    expect(formatAge("2026-12-06T11:01:00Z", now)).toBe("59 min ago");
    expect(formatAge("2026-12-06T11:00:00Z", now)).toBe("1 h ago");
    expect(formatAge("2026-12-04T12:01:00Z", now)).toBe("47 h ago");
    expect(formatAge("2026-12-04T12:00:00Z", now)).toBe("2 d ago");
    expect(formatAge("garbage", now)).toBeUndefined();
    expect(formatAge(undefined, now)).toBeUndefined();
  });

  it("formats clock times and weekdays", () => {
    expect(formatClock(new Date("2026-12-06T07:05:00Z"))).toBe("07:05");
    expect(formatClock(new Date("2026-12-06T23:40:00Z"))).toBe("23:40");
    expect(formatWeekday(new Date("2026-12-06T12:00:00Z"))).toBe("Sun");
    expect(formatWeekday(new Date("2026-12-07T12:00:00Z"))).toBe("Mon");
  });
});
