import { useTasks } from '../hooks/useTasks'
import { formatShortDate } from '../services/taskStorage'
import { CheckCircleIcon, EditIcon, SparklesIcon, TrashIcon } from './Icons'

const priorityClasses = {
  Critical: 'priority-critical',
  High: 'priority-high',
  Medium: 'priority-medium',
  Low: 'priority-low',
}

export default function TaskRow({ task }) {
  const { toggleTask, openEditModal, deleteTask } = useTasks()

  return (
    <article className={`task-row${task.completed ? ' task-is-complete' : ''}`}>
      <button
        type="button"
        onClick={() => toggleTask(task.id)}
        aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
        className="task-complete-button"
      >
        <CheckCircleIcon checked={task.completed} className="w-5 h-5" />
      </button>

      <button type="button" className="task-row-content" onClick={() => openEditModal(task)}>
        <span className="task-row-title">
          {!task.completed && task.aiOrder != null && <span className="task-rank">#{task.aiOrder}</span>}
          <span>{task.title}</span>
        </span>
        <span className="task-row-meta">
          <span>{task.category}</span>
          {task.dueDate && <span>Due {formatShortDate(task.dueDate)}</span>}
          {task.estimatedDuration && <span>{task.estimatedDuration}</span>}
          {task.scheduleConfidence === 'uncertain' && <span>Needs clarification</span>}
        </span>
        {task.priorityReason && <span className="task-row-reason">{task.priorityReason}</span>}
      </button>

      <div className="task-row-actions">
        <span className={`priority-badge ${priorityClasses[task.priority] || 'priority-medium'}`}>
          <SparklesIcon />
          {task.priority}
        </span>
        <button type="button" className="icon-button" onClick={() => openEditModal(task)} aria-label={`Edit "${task.title}"`}>
          <EditIcon />
        </button>
        <button type="button" className="icon-button delete-action" onClick={() => deleteTask(task.id)} aria-label={`Delete "${task.title}"`}>
          <TrashIcon />
        </button>
      </div>
    </article>
  )
}
