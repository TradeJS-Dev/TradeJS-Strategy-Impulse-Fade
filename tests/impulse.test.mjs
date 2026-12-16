import test from "node:test";
import assert from "node:assert/strict";
import plugin, {
  parseConfig,
  defaultConfig,
  impulse,
  sizeShort,
} from "../dist/index.js";
const step = 900000;
function sample(patch = {}) {
  const data = Array.from({ length: 97 }, (_, i) => ({
    timestamp: i * step,
    open: 100,
    high: 101,
    low: 99,
    close: 100,
    turnover: 3,
    volume: 2,
  }));
  const bar = {
    ...data.at(-1),
    bybitSymbol: "ETHUSDT",
    bybitEligible: true,
    bybitBtc1hBps: 0,
    bybitBreadthPct: 50,
    high: 108,
    low: 98,
    close: 104,
    turnover: 19,
    ...patch,
  };
  data[96] = bar;
  return { bar, data };
}
test("strict single M15 plugin and backtest-only risk settings", () => {
  const [entry] = plugin.strategyEntries;
  assert.equal(entry.manifest.name, "ImpulseFade");
  assert.deepEqual(entry.parseConfig({}), defaultConfig);
  for (const cfg of [
    { ATR: 0 },
    { MAX_LOSS_VALUE: 0 },
    { TYPO: 1 },
    { ENV: "LIVE" },
    { INTERVAL: "60" },
    { BACKTEST_CAP_DELAYED_ENTRY_RISK: false },
    { BACKTEST_ENTRY_DELAY_BARS: 0 },
    { RISK_FEE_RATE: -1 },
  ])
    assert.throws(() => parseConfig(cfg));
});
test("exact boundaries include 4%, 0.6 and 5x, exclude extreme BTC, breadth, and the upper candle bound", () => {
  const { bar, data } = sample();
  const s = impulse(data, bar);
  assert.equal(s.closeLocationInRange, 0.6);
  assert.equal(s.turnoverRel20, 5);
  for (const patch of [
    { close: 105 },
    { close: 103.99 },
    { turnover: 18.999 },
    { bybitSymbol: "BTCUSDT" },
    { bybitSymbol: "ETHUSDC" },
    { bybitEligible: false },
    { bybitBreadthPct: 35 },
    { bybitBreadthPct: 65 },
    { bybitBreadthPct: undefined },
    { bybitBtc1hBps: -100 },
    { bybitBtc1hBps: 100 },
    { bybitBtc1hBps: NaN },
    { high: 98 },
  ]) {
    const b = sample(patch);
    assert.equal(impulse(b.data, b.bar), null);
  }
  assert.equal(impulse(data.slice(1), bar), null);
  data[90].turnover = NaN;
  assert.equal(impulse(data, bar), null);
});
test("stop above high uses larger buffer, size includes friction and no target", () => {
  const { bar } = sample();
  const plan = sizeShort(bar, 4, defaultConfig);
  assert.equal(plan.stopLossPrice, 109);
  assert.ok(plan.qty < 2);
  assert.equal(plan.qty * plan.lossPerUnit, 10);
  assert.equal(sizeShort(bar, 0, defaultConfig), null);
  assert.equal(sizeShort(bar, 0.01, defaultConfig).stopLossPrice, 108.052);
});
test("time exit uses the fourth completed candle, never adds, and clears state on a stop", async () => {
  const { bar, data } = sample();
  let position = null;
  const run = await plugin.strategyEntries[0].createCore({
    config: defaultConfig,
    data,
    strategyApi: {
      getCurrentPosition: async () => position,
      getBaseContext: () => ({ raw: { volatility: { atr: 4 } } }),
      skip: (code) => code,
      exit: (o) => o.code,
      entry: (o) => o,
    },
  });
  const decision = await run(bar);
  assert.equal(decision.direction, "SHORT");
  assert.deepEqual(decision.orderPlan.takeProfits, []);
  position = { qty: 1, price: 104, direction: "SHORT" };
  for (let i = 1; i <= 4; i++)
    assert.equal(
      await run({ ...bar, timestamp: bar.timestamp + i * step }),
      i === 4 ? "IF_ONE_HOUR" : "IF_POSITION_OPEN",
    );
  position = null;
  assert.equal(
    await run({ ...bar, timestamp: bar.timestamp + 5 * step }),
    "IF_NO_IMPULSE",
  );
  assert.equal((await run(bar)).direction, "SHORT");
  position = null;
  assert.equal(
    await run({ ...bar, timestamp: bar.timestamp + step }),
    "IF_NO_IMPULSE",
  );
});
