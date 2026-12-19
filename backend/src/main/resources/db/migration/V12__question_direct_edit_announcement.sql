-- Track direct question edits so course announcements also surface recent edits made without a resolved report.

ALTER TABLE questions
    ADD COLUMN IF NOT EXISTS last_edited_at   timestamp(6) with time zone,
    ADD COLUMN IF NOT EXISTS last_edited_by   uuid REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS last_change_type varchar(32),
    ADD COLUMN IF NOT EXISTS last_change_note varchar(500);

CREATE INDEX IF NOT EXISTS idx_questions_course_last_edited_at
    ON questions (course_id, last_edited_at DESC)
    WHERE last_edited_at IS NOT NULL;

-- Backfill recent direct edits (last 14 days) from audit_logs so existing recent updates show up immediately.
UPDATE questions q
SET last_edited_at   = sub.ts,
    last_edited_by   = u.id,
    last_change_type = 'UPDATED',
    last_change_note = 'Ενημερώθηκε η εκφώνηση ή οι επιλογές της ερώτησης.'
FROM (
    SELECT DISTINCT ON (resource_id)
           resource_id::bigint AS qid,
           actor_id,
           timestamp AS ts
    FROM audit_logs
    WHERE action = 'QUESTION_UPDATED'
      AND resource_type = 'QUESTION'
      AND status = 'SUCCESS'
      AND resource_id ~ '^[0-9]+$'
      AND timestamp >= NOW() - INTERVAL '14 days'
    ORDER BY resource_id, timestamp DESC
) sub
LEFT JOIN users u ON u.id = sub.actor_id
WHERE q.id = sub.qid
  AND q.last_edited_at IS NULL;
