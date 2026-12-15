-- Cuadrix: every trade.
-- The list of trades now lives in the app (web/src/config/trades.ts), so
-- adding a trade no longer needs a database change. The database only checks
-- that trade names look like trade names, and that there aren't too many.

alter table public.businesses drop constraint if exists businesses_trade_check;
alter table public.businesses add constraint businesses_trade_check
  check (trade ~ '^[a-z_]{2,30}$');

alter table public.businesses drop constraint if exists businesses_trades_check;
alter table public.businesses add constraint businesses_trades_check
  check (
    cardinality(trades) <= 40
    and array_to_string(trades, ',') ~ '^([a-z_]{2,30}(,|$))*$'
  );
