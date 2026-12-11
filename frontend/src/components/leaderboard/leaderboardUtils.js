// Utility helpers for Leaderboard values formatting, relative bars, and user matching.

export function formatValue(tab, val) {
  if (val == null || Number.isNaN(Number(val))) return '0'
  const num = Number(val)
  if (tab === 'users' || tab === 'coursesAvg') {
    return `${num.toFixed(1)}%`
  }
  if (tab === 'popularCourses') {
    return `${Math.round(num)} κουίζ`
  }
  if (tab === 'helpers') {
    const rounded = Math.round(num)
    return `${rounded} ${rounded === 1 ? 'ερώτηση' : 'ερωτήσεις'}`
  }
  return num.toString()
}

export function computeBarPercent(tab, val, maxVal) {
  const num = Number(val)
  if (!Number.isFinite(num) || num <= 0) return 0
  if (tab === 'users' || tab === 'coursesAvg') {
    return Math.min(100, Math.max(0, num))
  }
  if (!Number.isFinite(maxVal) || maxVal <= 0) return 0
  return Math.min(100, Math.max(4, (num / maxVal) * 100))
}

export function isCurrentUserRow(row, user, tab) {
  if (!user || !row) return false
  const uName = user.username?.toLowerCase().trim()

  if (row.username && uName) {
    return row.username.toLowerCase().trim() === uName
  }

  if (!row.name) return false
  const rName = row.name.toLowerCase().trim()
  if (tab === 'helpers') {
    return Boolean(uName && rName === uName)
  }

  const dName = user.displayName?.toLowerCase().trim()
  const pName = user.publicName?.toLowerCase().trim()
  const discord = user.discordName?.toLowerCase().trim().replace(/^@/, '')

  if (pName && rName === pName) return true
  if (dName && rName === dName) return true
  if (discord && (rName === discord || rName === `@${discord}`)) return true
  if (uName && rName === uName) return true

  return false
}
