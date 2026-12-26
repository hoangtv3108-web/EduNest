\set ON_ERROR_STOP on
BEGIN READ ONLY;
SELECT version(), current_database(), pg_database_size(current_database()) AS bytes;
SELECT name, setting, unit FROM pg_settings
WHERE name IN ('max_connections','shared_buffers','work_mem','effective_cache_size','track_io_timing')
ORDER BY name;
SELECT format('SELECT %L AS relation, count(*) AS rows FROM public.%I;', tablename, tablename)
FROM pg_tables WHERE schemaname='public' ORDER BY tablename \gexec
SELECT relname AS relation, n_live_tup, seq_scan, idx_scan, pg_total_relation_size(relid) AS bytes
FROM pg_stat_user_tables ORDER BY relname;
SELECT state, wait_event_type, count(*) FROM pg_stat_activity
WHERE datname=current_database() GROUP BY state, wait_event_type ORDER BY state, wait_event_type;
SELECT numbackends, deadlocks, blks_read, blks_hit, temp_bytes
FROM pg_stat_database WHERE datname=current_database();
SELECT count(*) FILTER (WHERE trang_thai='DA_THANH_TOAN') AS paid,
       count(*) FILTER (WHERE trang_thai='CHUA_THANH_TOAN') AS unpaid,
       sum(so_tien) FILTER (WHERE trang_thai='DA_THANH_TOAN') AS paid_vnd,
       sum(so_tien) FILTER (WHERE trang_thai='CHUA_THANH_TOAN') AS unpaid_vnd
FROM hoa_don_hoc_phi;
SELECT state, count(*) FROM sms_reminder_event GROUP BY state ORDER BY state;
ROLLBACK;
