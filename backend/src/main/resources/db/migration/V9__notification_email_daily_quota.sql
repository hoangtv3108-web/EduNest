-- Global quota contains only the local calendar day and a counter.
CREATE TABLE email_fallback_daily_quota (
    local_day date PRIMARY KEY,
    reserved integer NOT NULL CHECK (reserved > 0)
);
REVOKE DELETE, TRUNCATE ON email_fallback_daily_quota FROM edunest_app;
GRANT SELECT, INSERT, UPDATE ON email_fallback_daily_quota TO edunest_app;
