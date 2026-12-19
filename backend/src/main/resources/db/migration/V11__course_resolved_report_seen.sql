-- Track when a logged-in student last viewed or dismissed recent resolved question reports for a course.

CREATE TABLE user_course_report_seen (
    user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id    bigint NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    last_seen_at timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (user_id, course_id)
);
