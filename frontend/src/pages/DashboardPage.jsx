import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTasks } from '../hooks/useTasks'
import { formatShortDate } from '../services/taskStorage'
import TaskRow from '../components/TaskRow'
import { PlusIcon, SparklesIcon } from '../components/Icons'

const taskFilters = ['All', 'Completed', 'In Progress']

function sortByAiOrder(items) {
  return [...items].sort((a, b) => {
    if (a.aiOrder != null && b.aiOrder != null) return a.aiOrder - b.aiOrder
    if (a.aiOrder != null) return -1
    if (b.aiOrder != null) return 1
    return b.id - a.id
  })
}

function StatCard({ label, value, note, accent }) {
  return (
    <article className={`stat-card ${accent || ''}`}>
      <div className="stat-card-top">
        <span>{label}</span>
        <span className="stat-indicator" aria-hidden="true">↗</span>
      </div>
      <strong>{value}</strong>
      <p>{note}</p>
    </article>
  )
}

export default function DashboardPage() {
  const {
    tasks,
    filteredTasks,
    loadingTasks,
    metrics,
    weekDays,
    selectedDate,
    setSelectedDate,
    openCreateModal,
  } = useTasks()
  const [taskFilter, setTaskFilter] = useState('All')

  const visibleTasks = useMemo(() => {
    const matches = filteredTasks.filter((task) => {
      if (taskFilter === 'Completed') return task.completed
      if (taskFilter === 'In Progress') return task.status === 'In Progress'
      return true
    })
    return sortByAiOrder(matches).slice(0, 5)
  }, [filteredTasks, taskFilter])

  const taskCount = tasks.length

  return (
    <div className="dashboard-layout">
      <section className="dashboard-main-column">
        <section className="welcome-hero">
          <div className="hero-copy">
            <span className="hero-kicker"><span className="live-dot" /> PRO ACTIVE</span>
            <h2>Take charge<br />of your activity.</h2>
            <p>Organize your work, stay focused, and let your priorities find their place.</p>
            <Link to="/ai-assistant" className="hero-ai-link">
              <SparklesIcon />
              See your AI recommendation
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="hero-art" aria-hidden="true">
            <span className="hero-orbit hero-orbit-back" />
            <span className="hero-orbit hero-orbit-front" />
            <span className="hero-orbit-core" />
            <span className="hero-count">{loadingTasks ? '—' : String(metrics.activeCount).padStart(2, '0')}<small>active</small></span>
          </div>
        </section>

        <section className="stat-grid" aria-label="Task statistics">
          <StatCard
            label="Current tasks"
            value={loadingTasks ? '—' : metrics.activeCount}
            note={`${metrics.pendingCount} pending`}
            accent="stat-lime"
          />
          <StatCard
            label="Completed"
            value={loadingTasks ? '—' : metrics.completedCount}
            note={`${metrics.completionRate}% of all tasks`}
          />
          <StatCard
            label="In progress"
            value={loadingTasks ? '—' : metrics.inProgressCount}
            note={`${metrics.dueTodayCount} need attention today`}
            accent="stat-blue"
          />
        </section>

        <section className="dashboard-insights">
          <article className="panel completion-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">YOUR MOMENTUM</p>
                <h2>Weekly completion</h2>
              </div>
              <span className="completion-value">{loadingTasks ? '—' : `${metrics.weeklyCompletionRate}%`}</span>
            </div>
            <p className="muted-copy">
              {metrics.weeklyCompletedCount} of {metrics.weeklyTaskCount} tasks due this week completed
            </p>
            <div className="weekly-chart" aria-label="Task completion by day this week">
              {metrics.weeklyBars.map((bar) => (
                <button
                  type="button"
                  key={bar.dateKey}
                  className={`chart-day${bar.isCurrent ? ' is-selected' : ''}`}
                  onClick={() => setSelectedDate(bar.dateKey)}
                  aria-label={`${bar.label}: ${bar.completed} of ${bar.total} tasks completed`}
                >
                  <span className="chart-percent">{bar.percentage}%</span>
                  <span className="chart-track">
                    <span
                      className={`chart-bar${bar.total === 0 ? ' is-empty' : ''}`}
                      style={{ height: `${bar.total === 0 ? 8 : Math.max(12, bar.percentage)}%` }}
                    />
                  </span>
                  <span className="chart-label">{bar.label}</span>
                </button>
              ))}
            </div>
          </article>

          <article className="panel week-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">PLAN YOUR WEEK</p>
                <h2>Task overview</h2>
              </div>
              <span className="week-range">{formatShortDate(weekDays[0].dateKey)} – {formatShortDate(weekDays[6].dateKey)}</span>
            </div>
            <div className="week-strip" aria-label="Select a day">
              {weekDays.map((day) => (
                <button
                  type="button"
                  key={day.dateKey}
                  onClick={() => setSelectedDate(day.dateKey)}
                  className={`week-day${selectedDate === day.dateKey ? ' is-selected' : ''}`}
                  aria-pressed={selectedDate === day.dateKey}
                >
                  <span>{day.weekday}</span>
                  <strong>{day.dayNumber}</strong>
                  <i aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="week-footer">
              <span>{loadingTasks ? 'Loading your tasks…' : `${taskCount} tasks in your workspace`}</span>
              <button type="button" className="button button-primary" onClick={openCreateModal}>
                <PlusIcon />
                <span>Create new task</span>
              </button>
            </div>
          </article>
        </section>
      </section>

      <aside className="panel my-tasks-panel" aria-label="My tasks">
        <div className="panel-heading task-panel-heading">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2>My tasks</h2>
          </div>
          <Link className="text-link" to="/tasks">View all <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="task-filter-tabs" role="group" aria-label="Filter dashboard tasks">
          {taskFilters.map((filter) => (
            <button
              type="button"
              key={filter}
              onClick={() => setTaskFilter(filter)}
              className={taskFilter === filter ? 'is-selected' : ''}
              aria-pressed={taskFilter === filter}
            >
              {filter}
            </button>
          ))}
        </div>
        <p className="task-result-count">
          {loadingTasks ? 'Loading tasks…' : `${visibleTasks.length} of ${filteredTasks.length} shown`}
        </p>
        <div className="dashboard-task-list">
          {visibleTasks.length ? visibleTasks.map((task) => (
            <TaskRow key={task.id} task={task} variant="dark" />
          )) : (
            <div className="empty-state">
              <span className="empty-state-icon"><SparklesIcon /></span>
              <p>{loadingTasks ? 'Fetching your tasks from the workspace.' : 'No tasks match this view yet.'}</p>
              {!loadingTasks && (
                <button type="button" className="text-link" onClick={openCreateModal}>Create a task</button>
              )}
            </div>
          )}
        </div>
        <Link className="panel-footer-link" to="/calendar">
          Open calendar <span aria-hidden="true">→</span>
        </Link>
      </aside>
    </div>
  )
}
