import { useEffect, useRef, useState } from 'react'

function computeRemaining(durationSeconds, startedAt, expiresAt) {
  if (expiresAt) {
    const endMs = new Date(expiresAt).getTime()
    if (!Number.isNaN(endMs)) {
      return Math.max(0, Math.ceil((endMs - Date.now()) / 1000))
    }
  }
  if (!durationSeconds || !startedAt) return null
  const elapsed = Math.floor((Date.now() - startedAt) / 1000)
  return Math.max(0, durationSeconds - elapsed)
}

// Returns remaining seconds (or null when no timer). Calls onZero once when it hits 0.
export function useCountdown(durationSeconds, startedAt, onZero, expiresAt = null) {
  const hasTimer = Boolean(expiresAt) || Boolean(durationSeconds && startedAt)

  const [remaining, setRemaining] = useState(() =>
    computeRemaining(durationSeconds, startedAt, expiresAt)
  )

  const onZeroRef = useRef(onZero)
  useEffect(() => {
    onZeroRef.current = onZero
  })

  const hasFiredRef = useRef(false)

  useEffect(() => {
    hasFiredRef.current = false
    if (!hasTimer) return

    function tick() {
      const left = computeRemaining(durationSeconds, startedAt, expiresAt)
      setRemaining(left)
      if (left != null && left <= 0 && !hasFiredRef.current) {
        hasFiredRef.current = true
        onZeroRef.current?.()
      }
    }

    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [hasTimer, durationSeconds, startedAt, expiresAt])

  return hasTimer ? remaining : null
}
