import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTasks } from '../hooks/useTasks'
import { PlusIcon, SearchIcon } from './Icons'

const pageTitles = {
  '/dashboard': 'Your workspace',
  '/tasks': 'Tasks',
  '/calendar': 'Calendar',
  '/statistics': 'Statistics',
  '/ai-assistant': 'AI Assistant',
  '/settings': 'Settings',
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function TopNav() {
  const location = useLocation()
  const { searchQuery, setSearchQuery, openCreateModal } = useTasks()
  const { authenticated, loading: authLoading, signOut } = useAuth()

  return (
    <header className="topbar">
      <div className="topbar-title">
        <p className="eyebrow">{getGreeting()}</p>
        <h1>{pageTitles[location.pathname] || 'Your workspace'}</h1>
      </div>
      <div className="topbar-actions">
        <label className="search-field">
          <SearchIcon />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search">
              Clear
            </button>
          )}
        </label>
        <button type="button" className="button button-primary topbar-create" onClick={openCreateModal}>
          <PlusIcon />
          <span>New task</span>
        </button>
        <button
          type="button"
          className="button button-secondary auth-action"
          onClick={signOut}
          disabled={authLoading}
        >
          {authLoading ? 'Checking…' : 'Sign out'}
        </button>
        <div className="workspace-avatar" title="Ncolyse workspace" aria-label="Ncolyse workspace">
          N
        </div>
      </div>
    </header>
  )
}
