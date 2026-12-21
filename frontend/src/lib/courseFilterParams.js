// Shared helpers for persisting course filter state in URL query parameters.

export function parseSemestersParam(raw) {
  if (!raw) return []
  const seen = new Set()
  for (const part of raw.split(',')) {
    const n = Number(part.trim())
    if (Number.isInteger(n) && n >= 1 && n <= 12) {
      seen.add(n)
    }
  }
  return [...seen].sort((a, b) => a - b)
}

export function serializeSemestersParam(semesters) {
  if (!semesters || semesters.length === 0) return ''
  return [...new Set(semesters)].sort((a, b) => a - b).join(',')
}

export function buildBackTo(basePath, fromSearch) {
  return typeof fromSearch === 'string' && fromSearch.startsWith('?')
    ? `${basePath}${fromSearch}`
    : basePath
}
