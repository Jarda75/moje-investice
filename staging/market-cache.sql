-- Staging only. Apply to a test database before approving production.
begin;
create table public.market_quote_cache (
 symbol text primary key check (symbol ~ '^[A-Z][A-Z0-9-]{0,14}$'),
 currency text not null check (currency='USD'),
 exchange text not null check (exchange in ('NASDAQ','NYSE','NYSE AMERICAN','NYSE ARCA')),
 price numeric not null check (price>0 and price<1000000000),
 quote_time timestamptz not null,
 fetched_at timestamptz not null default now()
);
create table public.market_quote_attempts (
 symbol text not null check (symbol ~ '^[A-Z][A-Z0-9-]{0,14}$'),
 attempted_at timestamptz not null,
 primary key(symbol,attempted_at)
);
create index market_quote_attempts_time_idx on public.market_quote_attempts(attempted_at);
alter table public.market_quote_cache enable row level security;
alter table public.market_quote_attempts enable row level security;
revoke all on public.market_quote_cache,public.market_quote_attempts from public,anon,authenticated;
grant select,insert,update on public.market_quote_cache to service_role;
grant select,insert,delete on public.market_quote_attempts to service_role;

-- Reserve credits atomically BEFORE upstream requests, even when they fail.
create function public.market_quote_claim(p_symbols text[])
returns table(symbol text, claimed_at timestamptz)
language plpgsql security invoker set search_path='' as $$
declare t timestamptz; allowance integer;
begin
 if coalesce(cardinality(p_symbols),0)>500 then raise exception 'Too many symbols'; end if;
 perform pg_catalog.pg_advisory_xact_lock(187442,147);
 t:=clock_timestamp();
 delete from public.market_quote_attempts a where a.attempted_at<t-interval '25 hours';
 select greatest(0,least(6-count(*) filter(where a.attempted_at>t-interval '60 seconds'),700-count(*) filter(where a.attempted_at>t-interval '24 hours')))::integer
 into allowance from public.market_quote_attempts a;
 return query
 with eligible as (
 select distinct x as sym from unnest(p_symbols) x
 where x ~ '^[A-Z][A-Z0-9-]{0,14}$'
 and not exists(select 1 from public.market_quote_attempts a where a.symbol=x and a.attempted_at>t-interval '30 minutes')
 ), ordered as (
 select e.sym from eligible e left join public.market_quote_cache c on c.symbol=e.sym
 order by c.fetched_at asc nulls first,e.sym limit allowance
 )
 insert into public.market_quote_attempts as a(symbol,attempted_at)
 select o.sym,t from ordered o returning a.symbol,a.attempted_at;
end $$;
revoke all on function public.market_quote_claim(text[]) from public,anon,authenticated;
grant execute on function public.market_quote_claim(text[]) to service_role;

create function public.market_quote_store(p_symbol text,p_exchange text,p_price numeric,p_quote_time timestamptz,p_claimed_at timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.market_quote_attempts a where a.symbol=p_symbol and a.attempted_at=p_claimed_at and a.attempted_at>clock_timestamp()-interval '2 minutes') then return false; end if;
 if p_quote_time>clock_timestamp()+interval '2 minutes' then return false; end if;
 insert into public.market_quote_cache as c(symbol,currency,exchange,price,quote_time,fetched_at)
 values(p_symbol,'USD',p_exchange,p_price,p_quote_time,clock_timestamp())
 on conflict(symbol) do update set exchange=excluded.exchange,price=excluded.price,quote_time=excluded.quote_time,fetched_at=excluded.fetched_at
 where excluded.quote_time>=c.quote_time;
 return found;
end $$;
revoke all on function public.market_quote_store(text,text,numeric,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.market_quote_store(text,text,numeric,timestamptz,timestamptz) to service_role;
commit;
