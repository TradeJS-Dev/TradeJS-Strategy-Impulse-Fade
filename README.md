# ImpulseFade

Research-only TradeJS strategy for Bybit linear USDT perpetuals on closed M15 bars. It implements rule 98969 and only opens shorts. The filter requires a four-hour gain of at least 4%, a close in [60%, 70%) of the candle range and turnover at least five times the 20-bar average including this candle.

> **[Trading risks](https://docs.tradejs.dev/introduction/trading-risks)**
>
> Strategy signals and settings do not constitute investment advice.
> Backtests simulate trades on historical data and cannot guarantee future returns.
> You can lose your entire trading capital. Leverage magnifies losses.
> Software errors and connection or exchange failures can disrupt automated orders.
> You are responsible for your settings, risk limits and trading decisions.

Pass the stock TradeJS backtest runner a frozen, continuous instrument history and aligned BTC bars. The caller must attach these fields to each signal candle from the same closed Bybit snapshot.

- `bybitSymbol` identifies the USDT contract. BTC is excluded from entries.
- `bybitEligible` requires the original 96-bar warmup and valid previous-day turnover baseline.
- `bybitBtc1hBps` is the one-hour BTC return in basis points, strictly between −100 and 100.
- `bybitBreadthPct` is the percentage of warmed contracts with a higher close than one bar earlier, strictly between 35 and 65.

No signal is generated when market metadata is absent. Use the frozen-market option of `testing` with a framework build supporting `BACKTEST_CAP_DELAYED_ENTRY_RISK`. Entries are delayed until the following open. The initial stop is the signal high plus the greater of 0.25 ATR(14) and 0.05% of the close. The quantity is reduced if the estimated risk at submission would exceed the requested budget. Use the same one-way fee and slippage assumptions in sizing and execution. There is no take-profit order. Remaining positions exit at the close of the fourth bar following the signal.

Run `yarn install --immutable` and `yarn checks` locally. Keep market data, run manifests and execution settings in the consuming research project.
