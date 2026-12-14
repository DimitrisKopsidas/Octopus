-- Track when the original reporter has seen the closed resolution of their question report,
-- and index reporter history + public resolved feed queries.

ALTER TABLE question_reports
    ADD COLUMN IF NOT EXISTS reporter_seen_at timestamp(6) with time zone;

CREATE INDEX IF NOT EXISTS idx_question_reports_reporter_created
    ON question_reports (reporter_id, created DESC);

CREATE INDEX IF NOT EXISTS idx_question_reports_reporter_unread
    ON question_reports (reporter_id)
    WHERE reporter_seen_at IS NULL AND status IN ('RESOLVED', 'DISMISSED');

CREATE INDEX IF NOT EXISTS idx_question_reports_public_resolved
    ON question_reports (resolved_at DESC)
    WHERE status = 'RESOLVED';
