const AUTH_ENDPOINT = '/api/v1/auth'

async function parseError(response) {
  try {
    const body = await response.json()
    if (typeof body?.detail === 'string') return body.detail
  } catch {
    // Non-JSON response bodies use the status fallback below.
  }
  return `Authentication request failed with status ${response.status}`
}

export async function fetchAuthSession() {
  const response = await fetch(`${AUTH_ENDPOINT}/session`, {
    credentials: 'same-origin',
  })
  if (!response.ok) throw new Error(await parseError(response))
  return response.json()
}

export async function logoutApi() {
  const response = await fetch(`${AUTH_ENDPOINT}/logout`, {
    method: 'POST',
    credentials: 'same-origin',
  })
  if (!response.ok) throw new Error(await parseError(response))
  return response.json()
}
