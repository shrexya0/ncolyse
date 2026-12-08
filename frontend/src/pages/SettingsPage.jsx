import { useTasks } from '../hooks/useTasks'
import { useAuth } from '../context/AuthContext'
import { RefreshIcon, SparklesIcon } from '../components/Icons'

function SettingRow({ title, description, status, action, children }) {
  return (
    <div className="setting-row">
      <div className="setting-row-copy">
        <h3>{title}</h3>
        <p>{description}</p>
        {status && <span className="setting-status">{status}</span>}
      </div>
      {children || action}
    </div>
  )
}

export default function SettingsPage() {
  const { tasks, loadingTasks, apiError, reloadTasks, aiState, refreshAiRecommendation } = useTasks()
  const { authenticated, oauth_enabled: oauthEnabled, loading: authLoading, signIn, signOut } = useAuth()

  return (
    <section className="route-page">
      <div className="route-heading">
        <div>
          <p className="eyebrow">WORKSPACE PREFERENCES</p>
          <h2>Settings</h2>
          <p className="muted-copy">Manage your connection to task data and AI prioritisation.</p>
        </div>
      </div>

      <div className="settings-layout">
        <section className="panel settings-panel">
          <p className="eyebrow">CONNECTED SERVICES</p>
          <h3 className="settings-section-title">Workspace connections</h3>
          <SettingRow
            title="Task service"
            description={loadingTasks ? 'Loading task data from the configured API.' : `${tasks.length} tasks currently available in this workspace.`}
            status={apiError ? 'Connection unavailable' : loadingTasks ? 'Connecting…' : 'Connected'}
            action={<button type="button" className="button button-outline" onClick={reloadTasks}><RefreshIcon /><span>Sync tasks</span></button>}
          />
          <SettingRow
            title="Gemini prioritisation"
            description="Re-evaluate active task order and scheduling suggestions with the configured backend."
            status={aiState.backendHealthy ? 'Service available' : 'Service unavailable'}
            action={<button type="button" className="button button-outline" onClick={refreshAiRecommendation} disabled={aiState.loading}><SparklesIcon /><span>{aiState.loading ? 'Working…' : 'Refresh AI order'}</span></button>}
          />
          <SettingRow
            title="Google sign-in"
            description="Sign in with Google to access tasks and AI recommendations scoped to your account."
            status={authLoading ? 'Checking sign-in…' : authenticated ? 'Signed in' : oauthEnabled ? 'Not signed in' : 'Not configured'}
            action={<button type="button" className="button button-outline" onClick={authenticated ? signOut : signIn} disabled={authLoading || (!authenticated && !oauthEnabled)}><span>{authenticated ? 'Sign out' : 'Sign in with Google'}</span></button>}
          />
        </section>

        <aside className="panel settings-note">
          <span className="settings-note-icon"><SparklesIcon /></span>
          <p className="eyebrow">ACCOUNT & DATA</p>
          <h3>Your task data is scoped to your Google account.</h3>
          <p className="muted-copy">Task APIs and AI recommendations only use tasks owned by the signed-in account. Existing unassigned tasks remain hidden until explicitly reviewed and assigned.</p>
        </aside>
      </div>
    </section>
  )
}
