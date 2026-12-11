-- Combined mistakes quizzes mix EXAM and MIDTERM questions (exam_type = NULL).
ALTER TABLE quiz_attempts ALTER COLUMN exam_type DROP NOT NULL;

-- Distinguishes mistakes-review attempts from custom simulations in history and results.
ALTER TABLE quiz_attempts ADD COLUMN is_mistakes boolean NOT NULL DEFAULT false;
