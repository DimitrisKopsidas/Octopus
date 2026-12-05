// Leaderboard endpoints (/api/v1/leaderboard — currently behind LEADERBOARD_ENABLED flag).
import { http, unwrap } from './client'

export const leaderboardApi = {
  getUsersAvg: () => unwrap(http.get('/leaderboard/users/avg')),
  getByCourse: (courseId) => unwrap(http.get(`/leaderboard/courses/${courseId}`)),
  getPopularCourses: () => unwrap(http.get('/leaderboard/courses/popular')),
  getCoursesAvg: () => unwrap(http.get('/leaderboard/courses/avg')),
  getHelpersTotalQuestions: () => unwrap(http.get('/leaderboard/helpers/total_questions')),
}
