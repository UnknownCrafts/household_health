// @ts-check
/* global process */
// Workers inherit TZ from this process; the tests are written for UTC.
process.env.TZ = "UTC";

/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  checkers: ["typescript"],
  tsconfigFile: "tsconfig.json",
  mutate: ["src/**/*.ts", "!src/types.ts", "!src/styles.ts"],
  reporters: ["clear-text", "progress", "html"],
  htmlReporter: {
    fileName: "reports/mutation/index.html",
  },
  coverageAnalysis: "perTest",
  incremental: false,
  thresholds: {
    high: 100,
    low: 100,
    break: 100,
  },
};
