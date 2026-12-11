-- Harden constraints and add performance indexes for mistakes, reports, and leaderboard queries.

-- 1. Mistakes attempts: partial composite index + strict CHECK constraints
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_course_finished
    ON quiz_attempts (user_id, course_id)
    WHERE finished_at IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_attempt_exam_type_required') THEN
        ALTER TABLE quiz_attempts
            ADD CONSTRAINT ck_attempt_exam_type_required
            CHECK (is_mistakes OR exam_type IS NOT NULL);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_attempt_mistakes_standalone') THEN
        ALTER TABLE quiz_attempts
            ADD CONSTRAINT ck_attempt_mistakes_standalone
            CHECK (NOT is_mistakes OR (quiz_id IS NULL AND set_num IS NULL));
    END IF;
END $$;

-- 2. Question reports: tighten partial-null CHECK loopholes + covering/partial indexes
ALTER TABLE question_reports DROP CONSTRAINT IF EXISTS ck_question_reports_claimed;
ALTER TABLE question_reports
    ADD CONSTRAINT ck_question_reports_claimed CHECK (
        (status = 'IN_PROGRESS' AND claimed_by IS NOT NULL AND claimed_at IS NOT NULL)
        OR (status <> 'IN_PROGRESS' AND claimed_by IS NULL AND claimed_at IS NULL)
    );

ALTER TABLE question_reports DROP CONSTRAINT IF EXISTS ck_question_reports_resolved;
ALTER TABLE question_reports
    ADD CONSTRAINT ck_question_reports_resolved CHECK (
        (status IN ('RESOLVED', 'DISMISSED') AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL)
        OR (status NOT IN ('RESOLVED', 'DISMISSED') AND resolved_by IS NULL AND resolved_at IS NULL)
    );

CREATE INDEX IF NOT EXISTS idx_question_reports_claimed_by
    ON question_reports (claimed_by, created DESC)
    WHERE status = 'IN_PROGRESS';

CREATE INDEX IF NOT EXISTS idx_question_reports_resolved_by_question
    ON question_reports (resolved_by, question_id)
    WHERE status = 'RESOLVED';

CREATE INDEX IF NOT EXISTS idx_question_reports_active_question
    ON question_reports (question_id)
    WHERE status IN ('OPEN', 'IN_PROGRESS');

-- 3. Leaderboard read performance indexes
CREATE INDEX IF NOT EXISTS idx_questions_active_created_by
    ON questions (created_by)
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_bundle_answers_answer_bundle
    ON bundle_answers (answer_id, bundle_id);
