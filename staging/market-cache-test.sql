-- Only run against isolated test DB with empty new tables. Rolls back.
begin;
do $$
declare n int; stamp timestamptz; ok boolean;
begin
 if exists(select 1 from public.market_quote_attempts) then raise exception 'Expected empty test database';end if;
 select count(*),min(claimed_at) into n,stamp from public.market_quote_claim(array['TESTA','TESTB','TESTC','TESTD','TESTE','TESTF','TESTG','TESTA']);
 if n<>6 then raise exception 'Minute limit or duplicates';end if;
 select count(*) into n from public.market_quote_claim(array['TESTZ']);
 if n<>0 then raise exception 'Concurrent window limit';end if;
 select public.market_quote_store('TESTA','NASDAQ',100,now()-interval '1 minute',stamp) into ok;
 if not ok then raise exception 'Store failed';end if;
 select public.market_quote_store('TESTA','NASDAQ',90,now()-interval '2 minutes',stamp) into ok;
 if ok then raise exception 'Old quote overwritten';end if;
 select public.market_quote_store('TESTZ','NASDAQ',100,now(),stamp) into ok;
 if ok then raise exception 'Unreserved quote accepted';end if;
 update public.market_quote_attempts set attempted_at=now()-interval '2 minutes';
 select count(*) into n from public.market_quote_claim(array['TESTA']);
 if n<>0 then raise exception 'Cooldown failed';end if;
 if has_function_privilege('authenticated','public.market_quote_claim(text[])','EXECUTE') or has_function_privilege('anon','public.market_quote_claim(text[])','EXECUTE') then raise exception 'Public RPC';end if;
 if has_table_privilege('authenticated','public.market_quote_cache','SELECT') or has_table_privilege('anon','public.market_quote_cache','SELECT') then raise exception 'Public cache';end if;
end $$;
rollback;
