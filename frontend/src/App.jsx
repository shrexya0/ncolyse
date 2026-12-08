import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { TaskProvider } from './context/TaskContext'
import { useTasks } from './hooks/useTasks'
import AiAssistantPage from './pages/AiAssistantPage'
import CalendarPage from './pages/CalendarPage'
import DashboardPage from './pages/DashboardPage'
import SettingsPage from './pages/SettingsPage'
import TasksPage from './pages/TasksPage'
import StatisticsView from './components/StatisticsView'
import TopNav from './components/TopNav'
import TaskModal from './components/TaskModal'
import { ChartIcon, HomeIcon, InboxIcon, SparklesIcon } from './components/Icons'

const navigation = [
  { to: '/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/tasks', label: 'Tasks', icon: InboxIcon },
  { to: '/calendar', label: 'Calendar', icon: CalendarIcon },
  { to: '/statistics', label: 'Statistics', icon: ChartIcon },
  { to: '/ai-assistant', label: 'AI Assistant', icon: SparklesIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function CalendarIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  )
}

function SettingsIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" transform="translate(-1 -1)" />
    </svg>
  )
}

function SidebarLink({ item, mobile = false }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end
      className={({ isActive }) =>
        `nav-link${isActive ? ' is-active' : ''}${mobile ? ' mobile-nav-link' : ''}`
      }
    >
      <Icon className="nav-icon" />
      <span>{item.label}</span>
    </NavLink>
  )
}

function AppShell() {
  const { apiError, reloadTasks } = useTasks()
  const { error: authError, notice: authNotice, refreshSession, clearMessages } = useAuth()
  const location = useLocation()
  const isDashboard = location.pathname === '/dashboard'

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <NavLink className="brand-mark" to="/dashboard" aria-label="Ncolyse dashboard">
          <span>Ncolyse</span>
          <span className="brand-spark">✦</span>
        </NavLink>

        <nav className="desktop-nav" aria-label="Primary navigation">
          <span className="nav-caption">Workspace</span>
          {navigation.map((item) => <SidebarLink key={item.to} item={item} />)}
        </nav>

        <div className="sidebar-promo">
          <span className="promo-icon"><SparklesIcon /></span>
          <p>Make room for work that matters.</p>
          <span className="promo-caption">Let Gemini help organize your day.</span>
          <NavLink to="/ai-assistant" className="promo-link" aria-label="Open AI Assistant">↗</NavLink>
        </div>
      </aside>

      <div className="app-main">
        <TopNav />
        {apiError && (
          <div className="connection-alert" role="alert">
            <span>{apiError}</span>
            <button type="button" onClick={reloadTasks}>Retry connection</button>
          </div>
        )}
        {authError && (
          <div className="connection-alert" role="alert">
            <span>{authError}</span>
            <button type="button" onClick={refreshSession}>Retry sign-in status</button>
          </div>
        )}
        {authNotice && (
          <div className="auth-notice" role="status">
            <span>{authNotice}</span>
            <button type="button" onClick={clearMessages} aria-label="Dismiss sign-in notice">Dismiss</button>
          </div>
        )}
        <main className={`page-content${isDashboard ? ' dashboard-page-content' : ''}`}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/statistics" element={<StatisticsView />} />
            <Route path="/ai-assistant" element={<AiAssistantPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map((item) => <SidebarLink key={item.to} item={item} mobile />)}
      </nav>
      <TaskModal />
    </div>
  )
}

function SignInScreen() {
  const { oauth_enabled: oauthEnabled, loading, error, signIn } = useAuth()

  return (
    <main className="auth-gate">
      <section className="auth-gate-card" aria-labelledby="sign-in-title">
        <p className="eyebrow">Ncolyse workspace</p>
        <h1 id="sign-in-title">Sign in to your tasks</h1>
        <p>Your tasks and AI recommendations are private to your Google account.</p>
        {error && <p className="auth-gate-error" role="alert">{error}</p>}
        {!oauthEnabled && (
          <p className="auth-gate-error" role="status">
            Google sign-in is not configured on this server. Configure the backend
            credentials and restart the API.
          </p>
        )}
        <button
          type="button"
          className="button button-primary auth-gate-button"
          onClick={signIn}
          disabled={loading || !oauthEnabled}
        >
          {loading ? 'Checking sign-in…' : 'Continue with Google'}
        </button>
      </section>
    </main>
  )
}

function AuthenticatedApp() {
  const { authenticated, loading } = useAuth()

  if (loading) {
    return <main className="auth-gate" aria-live="polite">Checking your sign-in…</main>
  }
  if (!authenticated) return <SignInScreen />

  return (
    <TaskProvider>
      <AppShell />
    </TaskProvider>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AuthenticatedApp />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
