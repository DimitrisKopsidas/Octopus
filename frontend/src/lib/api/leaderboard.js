// Leaderboard endpoints (/api/v1/leaderboard).
import { http, unwrap } from './client'

export const leaderboardApi = {
  getUsersAvg: () => unwrap(http.get('/leaderboard/users/avg')),
  getPopularCourses: () => unwrap(http.get('/leaderboard/courses/popular')),
  getCoursesAvg: () => unwrap(http.get('/leaderboard/courses/avg')),
  getHelpersTotalQuestions: () => unwrap(http.get('/leaderboard/helpers/total_questions')),
}
