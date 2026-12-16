import type { CreateStrategyCore } from "@tradejs/types";
import { isOpenPosition } from "@tradejs/strategy-kit/positions";
import { HOLD_BARS, impulse, M15, sizeShort } from "./engine.js";
import type { ImpulseFadeConfig } from "./config.js";
export const createCore: CreateStrategyCore<ImpulseFadeConfig> = async ({
  config,
  data,
  strategyApi: api,
}) => {
  if (
    config.ENV !== "BACKTEST" ||
    config.INTERVAL !== "15" ||
    config.BACKTEST_ENTRY_DELAY_BARS !== 1 ||
    config.BACKTEST_PRICE_MODE !== "open"
  )
    throw new Error("ImpulseFade requires M15 next-open backtesting");
  let exitBar: number | null = null;
  return async (bar) => {
    if (exitBar !== null) {
      const position = await api.getCurrentPosition();
      if (isOpenPosition(position)) {
        if (position.direction !== "SHORT" || bar.timestamp < exitBar)
          return api.skip("IF_POSITION_OPEN");
        return api.exit({ code: "IF_ONE_HOUR", direction: "SHORT" });
      }
      // The stop may already have executed, or the delayed order was rejected.
      exitBar = null;
    }
    const setup = impulse(data, bar);
    if (!setup) return api.skip("IF_NO_IMPULSE");
    if (isOpenPosition(await api.getCurrentPosition()))
      return api.skip("IF_POSITION_OPEN");
    const atr = api.getBaseContext()?.raw?.volatility?.atr;
    const risk = atr == null ? null : sizeShort(bar, atr, config);
    if (!risk) return api.skip("IF_NO_STOP");
    // Bars are stamped at their open. Fill at t+1 open and close at t+4 close.
    const deadline = bar.timestamp + HOLD_BARS * M15;
    const decision = await api.entry({
      direction: "SHORT",
      code: "IF_98969",
      signalId: `IF-98969-${setup.symbol}-${bar.timestamp}`,
      indicators: {
        ...setup,
        atr,
        plannedRisk: risk.lossPerUnit * risk.qty,
        signalBar: bar.timestamp,
        exitBar: deadline,
      },
      orderPlan: {
        qty: risk.qty,
        stopLossPrice: risk.stopLossPrice,
        takeProfits: [],
      },
    });
    exitBar = deadline;
    return decision;
  };
};
