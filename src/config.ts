import { createStrategyConfigParser } from "@tradejs/strategy-kit/config";
import type { StrategyConfig } from "@tradejs/types";
export const STRATEGY_NAME = "ImpulseFade";
export const defaultConfig = {
  ENV: "BACKTEST",
  INTERVAL: "15",
  BACKTEST_ENTRY_DELAY_BARS: 1,
  BACKTEST_CAP_DELAYED_ENTRY_RISK: true,
  BACKTEST_PRICE_MODE: "open" as const,
  MAKE_ORDERS: true,
  CLOSE_OPPOSITE_POSITIONS: false,
  AI_ENABLED: false,
  ML_ENABLED: false,
  MAX_LOSS_VALUE: 10,
  RISK_FEE_RATE: 0.00055,
  RISK_SLIPPAGE_BPS: 2,
  RISK_MARKET_IMPACT_BPS: 0,
  LEVERAGE: 10,
  ATR: 14,
  STOP_BUFFER_ATR: 0.25,
  STOP_BUFFER_PCT: 0.05,
} satisfies StrategyConfig;
export type ImpulseFadeConfig = typeof defaultConfig;
const parse = createStrategyConfigParser({
  strategyName: STRATEGY_NAME,
  defaults: defaultConfig,
});
export function parseConfig(input: unknown) {
  const config = parse(input);
  if (
    config.ENV !== "BACKTEST" ||
    config.INTERVAL !== "15" ||
    config.BACKTEST_PRICE_MODE !== "open" ||
    config.BACKTEST_ENTRY_DELAY_BARS !== 1 ||
    !config.BACKTEST_CAP_DELAYED_ENTRY_RISK ||
    config.AI_ENABLED ||
    config.ML_ENABLED
  )
    throw new Error(
      "ImpulseFade requires an ungated M15 backtest with next-open entries",
    );
  if (
    !(config.MAX_LOSS_VALUE > 0) ||
    !Number.isInteger(config.ATR) ||
    config.ATR < 1 ||
    config.LEVERAGE < 1 ||
    [
      config.RISK_FEE_RATE,
      config.RISK_SLIPPAGE_BPS,
      config.RISK_MARKET_IMPACT_BPS,
      config.STOP_BUFFER_PCT,
      config.STOP_BUFFER_ATR,
    ].some((x) => !Number.isFinite(x) || x < 0)
  )
    throw new Error("Invalid ImpulseFade risk parameters");
  return config;
}
