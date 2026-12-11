CREATE TABLE question_reports (
    id              uuid PRIMARY KEY,
    question_id     bigint NOT NULL REFERENCES questions(id),
    attempt_id      uuid REFERENCES quiz_attempts(id) ON DELETE SET NULL,
    reporter_id     uuid NOT NULL REFERENCES users(id),
    reason          varchar(32) NOT NULL,
    comment         varchar(1000),
    status          varchar(16) NOT NULL DEFAULT 'OPEN',
    claimed_by      uuid REFERENCES users(id),
    claimed_at      timestamp(6) with time zone,
    resolved_by     uuid REFERENCES users(id),
    resolution_note varchar(1000),
    created         timestamp(6) with time zone NOT NULL,
    resolved_at     timestamp(6) with time zone,
    CONSTRAINT ck_question_reports_reason CHECK (reason IN ('WRONG_ANSWER', 'TYPO', 'UNCLEAR', 'IMAGE_ISSUE', 'DUPLICATE', 'OTHER')),
    CONSTRAINT ck_question_reports_status CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'DISMISSED')),
    CONSTRAINT ck_question_reports_claimed CHECK ((status = 'IN_PROGRESS') = (claimed_by IS NOT NULL AND claimed_at IS NOT NULL)),
    CONSTRAINT ck_question_reports_resolved CHECK ((status IN ('RESOLVED', 'DISMISSED')) = (resolved_at IS NOT NULL AND resolved_by IS NOT NULL))
);

CREATE INDEX idx_question_reports_status_created ON question_reports(status, created DESC);
CREATE INDEX idx_question_reports_question_id ON question_reports(question_id);
CREATE INDEX idx_question_reports_resolved_by ON question_reports(resolved_by) WHERE status = 'RESOLVED';

-- One active report per user & question at a time to prevent spam duplicates.
CREATE UNIQUE INDEX uk_question_reports_open_user_question
    ON question_reports(reporter_id, question_id)
    WHERE status IN ('OPEN', 'IN_PROGRESS');
