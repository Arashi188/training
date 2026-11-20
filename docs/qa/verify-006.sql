select
  (select count(*) from information_schema.columns where table_schema='public' and table_name='courses' and column_name='voice_enabled') as courses_voice_enabled_col,
  (select count(*) from information_schema.tables where table_schema='public' and table_name='pronunciations') as pronunciations_table,
  (select count(*) from pg_policies where schemaname='public' and tablename='pronunciations') as pronunciations_policies,
  (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='pronunciations' and not t.tgisinternal) as pronunciations_triggers;