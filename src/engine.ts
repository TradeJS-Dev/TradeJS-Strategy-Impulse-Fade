import type { KlineChartItem } from "@tradejs/types";
import {
  buildStructureRiskPlan,
  resolveAtrBuffer,
} from "@tradejs/strategy-kit/risk";
import type { ImpulseFadeConfig } from "./config.js";

export const M15 = 900_000;
export const HOLD_BARS = 4;

// Bybit market-wide breadth on the same closed M15 candle is required.
// The optional Binance top-N series in BaseContext measures a different population.
export function impulse(data: readonly KlineChartItem[], bar: KlineChartItem) {
  const {
    bybitSymbol: symbol,
    bybitBtc1hBps: btc,
    bybitBreadthPct: breadth,
  } = bar;
  if (
    bar.bybitEligible !== true ||
    typeof symbol !== "string" ||
    symbol === "BTCUSDT" ||
    !symbol.endsWith("USDT") ||
    typeof btc !== "number" ||
    !(Math.abs(btc) < 100) ||
    typeof breadth !== "number" ||
    !(breadth > 35 && breadth < 65)
  )
    return null;
  const n = data.length;
  if (
    n < 97 ||
    data[n - 1].timestamp !== bar.timestamp ||
    data[n - 97].timestamp !== bar.timestamp - 96 * M15
  )
    return null;
  const origin = data[n - 17];
  if (
    !(origin.close > 0) ||
    origin.timestamp !== bar.timestamp - 16 * M15 ||
    !(bar.high > bar.low)
  )
    return null;
  const ret4hBps = (bar.close / origin.close - 1) * 10000;
  const location = (bar.close - bar.low) / (bar.high - bar.low);
  if (
    !Number.isFinite(ret4hBps) ||
    ret4hBps < 400 ||
    !(location >= 0.6 && location < 0.7)
  )
    return null;
  let sum = 0;
  for (let i = n - 20; i < n; i++) {
    const candle = data[i];
    if (
      candle.timestamp !== bar.timestamp - (n - 1 - i) * M15 ||
      !Number.isFinite(candle.turnover) ||
      candle.turnover < 0
    )
      return null;
    sum += candle.turnover;
  }
  const turnoverRel20 = bar.turnover / (sum / 20);
  if (!Number.isFinite(turnoverRel20) || turnoverRel20 < 5) return null;
  return {
    symbol,
    ret4hBps,
    closeLocationInRange: location,
    turnoverRel20,
    btc1hBps: btc,
    breadthPct: breadth,
  };
}

export function sizeShort(
  bar: KlineChartItem,
  atr: number,
  config: ImpulseFadeConfig,
) {
  if (!Number.isFinite(atr) || !(atr > 0) || !(bar.close > 0)) return null;
  const buffer = resolveAtrBuffer({
    atr,
    currentPrice: bar.close,
    atrMult: config.STOP_BUFFER_ATR,
    bufferPct: config.STOP_BUFFER_PCT,
  });
  const stopLossPrice = bar.high + buffer;
  if (!Number.isFinite(stopLossPrice) || stopLossPrice <= bar.close)
    return null;
  // Only size from the loss leg. There is no take-profit order.
  const plan = buildStructureRiskPlan({
    currentPrice: bar.close,
    direction: "SHORT",
    stopLossPrice,
    targetR: 0,
    maxLossValue: config.MAX_LOSS_VALUE,
    feeRate: config.RISK_FEE_RATE,
    slippageBps: config.RISK_SLIPPAGE_BPS + config.RISK_MARKET_IMPACT_BPS,
  });
  return Number.isFinite(plan.qty) && plan.qty > 0
    ? { qty: plan.qty, stopLossPrice, lossPerUnit: plan.lossPerUnit }
    : null;
}
