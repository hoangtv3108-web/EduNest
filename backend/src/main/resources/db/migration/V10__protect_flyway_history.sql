-- Flyway runs as the schema owner. The application's role needs no access to its history.
REVOKE ALL PRIVILEGES ON TABLE public.flyway_schema_history FROM edunest_app, PUBLIC;
