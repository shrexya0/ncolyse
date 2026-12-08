# Ncolyse frontend

Ncolyse is a React and Vite task workspace. The interface uses the existing FastAPI task API and shared task context for task data, Gemini prioritisation, calendar scheduling, search, and statistics.

## Routes

- `/dashboard` — live task metrics, weekly completion chart, date overview, and task list
- `/tasks` — searchable task list with category and status filters
- `/calendar` — weekly date selector and AI-suggested schedule
- `/statistics` — completion and category/priority breakdowns
- `/ai-assistant` — Gemini recommendation and active-task order
- `/settings` — API connection and prioritisation controls

The desktop shell uses a sidebar. At mobile widths it switches to a bottom navigation bar and stacks dashboard content.

## Development

From this directory:

```sh
npm install
npm run dev
npm run build
npm run lint
```

The Vite development server proxies `/api` requests to `http://127.0.0.1:8000` by default. Override the proxy target with `API_PROXY_TARGET`. For a deployed frontend, `VITE_API_BASE_URL` can provide the API base URL.
