import { useMemo, useState } from 'react'
import { useTasks } from '../hooks/useTasks'
import { CATEGORIES } from '../services/taskStorage'
import TaskRow from '../components/TaskRow'
import { PlusIcon } from '../components/Icons'

const statusFilters = ['All tasks', 'To do', 'In progress', 'Completed']

export default function TasksPage() {
  const {
    tasks,
    filteredTasks,
    loadingTasks,
    selectedCategory,
    setSelectedCategory,
    openCreateModal,
  } = useTasks()
  const [statusFilter, setStatusFilter] = useState('All tasks')

  const visibleTasks = useMemo(() => filteredTasks.filter((task) => {
    if (statusFilter === 'To do') return !task.completed && task.status !== 'In Progress'
    if (statusFilter === 'In progress') return task.status === 'In Progress'
    if (statusFilter === 'Completed') return task.completed
    return true
  }), [filteredTasks, statusFilter])

  const totalForFilter = (filter) => {
    if (filter === 'To do') return tasks.filter((task) => !task.completed && task.status !== 'In Progress').length
    if (filter === 'In progress') return tasks.filter((task) => task.status === 'In Progress').length
    if (filter === 'Completed') return tasks.filter((task) => task.completed).length
    return tasks.length
  }

  return (
    <section className="route-page">
      <div className="route-heading">
        <div>
          <p className="eyebrow">KEEP YOUR DAY MOVING</p>
          <h2>All tasks</h2>
          <p className="muted-copy">Your live task list, ordered with Gemini’s recommendations.</p>
        </div>
        <button type="button" className="button button-primary" onClick={openCreateModal}>
          <PlusIcon />
          <span>New task</span>
        </button>
      </div>

      <section className="panel task-list-panel">
        <div className="task-list-toolbar">
          <div className="task-filter-tabs" role="group" aria-label="Filter by task status">
            {statusFilters.map((filter) => {
              const label = filter === 'All tasks' ? filter : filter
              const countFilter = filter === 'All tasks' ? 'All tasks' : filter
              return (
                <button
                  type="button"
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={statusFilter === filter ? 'is-selected' : ''}
                  aria-pressed={statusFilter === filter}
                >
                  {label}<span className="filter-count">{totalForFilter(countFilter)}</span>
                </button>
              )
            })}
          </div>
          <label className="category-select-label">
            <span>Category</span>
            <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
              {CATEGORIES.map((category) => <option value={category} key={category}>{category}</option>)}
            </select>
          </label>
        </div>

        <div className="full-task-list">
          {loadingTasks ? (
            <p className="empty-state">Loading tasks from your workspace…</p>
          ) : visibleTasks.length ? (
            visibleTasks.map((task) => <TaskRow key={task.id} task={task} variant="dark" />)
          ) : (
            <div className="empty-state">
              <p>No tasks found for these filters.</p>
              <button type="button" className="text-link" onClick={openCreateModal}>Add a task</button>
            </div>
          )}
        </div>
        <div className="task-list-footer">{visibleTasks.length} tasks shown</div>
      </section>
    </section>
  )
}
