import { toDateKey } from './taskStorage'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''
const TASKS_ENDPOINT = `${API_BASE_URL}/api/v1/tasks`

function fromDueDateIso(dueDateIso) {
  if (!dueDateIso) return ''
  const dt = new Date(dueDateIso)
  if (Number.isNaN(dt.getTime())) return ''
  return toDateKey(dt)
}

export function normalizeTaskFromApi(apiTask) {
  return {
    id: apiTask.id,
    title: apiTask.title,
    description: apiTask.description || '',
    status: apiTask.status,
    completed: apiTask.status === 'Completed',
    category: apiTask.category,
    priority: apiTask.priority,
    priorityReason: apiTask.priority_reason || '',
    dueDate: fromDueDateIso(apiTask.suggested_due_date),
    suggestedDueDateIso: apiTask.suggested_due_date || null,
    suggestedScheduleBlock: apiTask.suggested_schedule_block || 'unscheduled',
    scheduleConfidence: apiTask.schedule_confidence || 'suggested',
    estimatedDuration: apiTask.estimated_duration || '',
    aiOrder: apiTask.ai_order ?? null,
    requiresImmediateAttention: Boolean(apiTask.requires_immediate_attention),
    clarificationQuestion: apiTask.clarification_question || '',
    createdAt: apiTask.created_at,
    updatedAt: apiTask.updated_at,
  }
}

async function parseErrorMessage(response) {
  try {
    const data = await response.json()
    if (typeof data?.detail === 'string') return data.detail
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      return data.detail.map((d) => d.msg).join(', ')
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return `Request failed with status ${response.status}`
}

export async function fetchTasksApi(filters = {}) {
  const params = new URLSearchParams()
  if (filters.category && filters.category !== 'All') {
    params.set('category', filters.category)
  }
  if (filters.priority) {
    params.set('priority', filters.priority)
  }
  if (filters.status) {
    params.set('status', filters.status)
  }
  const qs = params.toString()
  const res = await fetch(qs ? `${TASKS_ENDPOINT}?${qs}` : TASKS_ENDPOINT, {
    credentials: 'same-origin',
  })
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res))
  }
  const items = await res.json()
  return items.map(normalizeTaskFromApi)
}

export async function createTaskApi(input) {
  const body = {
    title: input.title.trim(),
    description: (input.description || '').trim() || null,
  }

  const res = await fetch(TASKS_ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res))
  }
  return normalizeTaskFromApi(await res.json())
}

export async function updateTaskApi(id, updates) {
  const body = {}
  if (updates.title !== undefined) body.title = updates.title.trim()
  if (updates.description !== undefined) {
    body.description = (updates.description || '').trim() || null
  }
  if (updates.status !== undefined) body.status = updates.status
  if (updates.completed !== undefined) {
    body.status = updates.completed ? 'Completed' : 'Pending'
  }

  const res = await fetch(`${TASKS_ENDPOINT}/${id}`, {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res))
  }
  return normalizeTaskFromApi(await res.json())
}

export async function reprioritizeTasksApi() {
  const res = await fetch(`${TASKS_ENDPOINT}/prioritize`, {
    method: 'POST',
    credentials: 'same-origin',
  })
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res))
  }
  const items = await res.json()
  return items.map(normalizeTaskFromApi)
}

export async function deleteTaskApi(id) {
  const res = await fetch(`${TASKS_ENDPOINT}/${id}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  })
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res))
  }
  return res.json()
}
