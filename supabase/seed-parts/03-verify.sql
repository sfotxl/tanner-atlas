select collection, count(*) as records from public.atlas_records group by collection order by collection;
select pg_column_size(public.atlas_snapshot()) as snapshot_bytes;
select grantee, privilege_type from information_schema.role_table_grants where table_schema='public' and table_name='atlas_records' and grantee in ('anon','authenticated');
