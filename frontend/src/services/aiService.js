const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

const PRIORITY_RANK = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
}

export function selectTopGeminiTask(tasks = []) {
  const active = tasks.filter((t) => !t.completed)
  if (active.length === 0) return null

  return [...active].sort((a, b) => {
    if (a.aiOrder != null && b.aiOrder != null) {
      return a.aiOrder - b.aiOrder
    }
    if (a.aiOrder != null) return -1
    if (b.aiOrder != null) return 1
    const rankDiff =
      (PRIORITY_RANK[a.priority] ?? 99) - (PRIORITY_RANK[b.priority] ?? 99)
    if (rankDiff !== 0) return rankDiff
    return a.id - b.id
  })[0]
}

export async function checkBackendHealth() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`)
    return res.ok
  } catch {
    return false
  }
}
