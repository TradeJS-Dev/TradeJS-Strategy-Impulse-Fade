import { defineStrategyPlugin } from "@tradejs/core/config";
import type { ValidatedStrategyRegistryEntry } from "@tradejs/strategy-kit/config";
import {
  defaultConfig,
  parseConfig,
  STRATEGY_NAME,
  type ImpulseFadeConfig,
} from "./config.js";
import { createCore } from "./core.js";
export { defaultConfig, parseConfig, STRATEGY_NAME, type ImpulseFadeConfig };
export { impulse, sizeShort } from "./engine.js";
const entry: ValidatedStrategyRegistryEntry<ImpulseFadeConfig> = {
  manifest: { name: STRATEGY_NAME },
  defaults: defaultConfig,
  parseConfig,
  createCore,
};
const plugin = defineStrategyPlugin({ strategyEntries: [entry] });
export const strategyEntries = plugin.strategyEntries;
export default plugin;
