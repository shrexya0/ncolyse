import { useTasks } from '../hooks/useTasks'
import { formatShortDate } from '../services/taskStorage'
import { CheckCircleIcon, EditIcon, SparklesIcon, TrashIcon } from './Icons'

const PRIORITY_STYLES = {
  coral: {
    Critical: 'bg-[#171717] text-[#E49585]',
    High: 'bg-[#171717]/20 text-[#171717]',
    Medium: 'bg-[#171717]/10 text-[#171717]/85',
    Low: 'bg-[#171717]/10 text-[#171717]/70',
  },
  dark: {
    Critical: 'bg-[#E49585] text-[#171717]',
    High: 'bg-[#E49585]/20 text-[#E49585]',
    Medium: 'bg-[#A9C9E8]/15 text-[#A9C9E8]',
    Low: 'bg-[#9DDDD0]/15 text-[#9DDDD0]',
  },
}

export default function TaskRow({ task, variant = 'dark' }) {
  const { toggleTask, openEditModal, deleteTask } = useTasks()
  const isCoral = variant === 'coral'

  const rowClasses = isCoral
    ? task.completed
      ? 'bg-transparent hover:bg-black/5 text-[#171717]/75'
      : 'bg-white/25 hover:bg-white/35 text-[#171717]'
    : task.completed
      ? 'bg-[#292929] hover:bg-[#313131] text-[#AFAFAF]'
      : 'bg-[#343434] hover:bg-[#3B3B3B] text-[#F5F5F5]'

  const priorityBadge =
    PRIORITY_STYLES[isCoral ? 'coral' : 'dark'][task.priority] ||
    PRIORITY_STYLES.dark.Medium

  return (
    <div
      className={`group flex items-start justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 transition ${rowClasses}`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => toggleTask(task.id)}
          aria-label={
            task.completed
              ? `Mark "${task.title}" incomplete`
              : `Mark "${task.title}" complete`
          }
          className="mt-0.5 shrink-0 flex items-center justify-center cursor-pointer"
        >
          <CheckCircleIcon
            checked={task.completed}
            dark={isCoral}
            className="w-5 h-5"
          />
        </button>

        <button
          type="button"
          onClick={() => openEditModal(task)}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {!task.completed && task.aiOrder != null && (
              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  isCoral
                    ? 'bg-[#171717]/15 text-[#171717]'
                    : 'bg-[#414141] text-[#F5F5F5]'
                }`}
              >
                #{task.aiOrder}
              </span>
            )}
            <p
              className={`text-sm font-medium truncate ${
                task.completed ? 'line-through opacity-75' : ''
              }`}
            >
              {task.title}
            </p>
          </div>

          <div
            className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] ${
              isCoral ? 'text-[#171717]/75' : 'text-[#AFAFAF]'
            }`}
          >
            <span>{task.category}</span>
            {task.estimatedDuration && <span>· {task.estimatedDuration}</span>}
            {task.dueDate && (
              <span>
                · {formatShortDate(task.dueDate)}
                {task.suggestedScheduleBlock &&
                task.suggestedScheduleBlock !== 'unscheduled'
                  ? ` (${task.suggestedScheduleBlock})`
                  : ''}
              </span>
            )}
            {task.scheduleConfidence === 'uncertain' && (
              <span className="font-medium underline decoration-dotted">
                · Needs clarification
              </span>
            )}
          </div>

          {task.priorityReason && (
            <p
              className={`mt-0.5 text-[11px] line-clamp-1 ${
                isCoral ? 'text-[#171717]/70' : 'text-[#AFAFAF]/90'
              }`}
              title={task.priorityReason}
            >
              {task.priorityReason}
            </p>
          )}
        </button>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
        <span
          title={task.priorityReason || `AI Priority: ${task.priority}`}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityBadge}`}
        >
          <SparklesIcon className="w-2.5 h-2.5" />
          <span>{task.priority}</span>
        </span>

        <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => openEditModal(task)}
            aria-label={`Edit "${task.title}"`}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              isCoral
                ? 'text-[#171717]/70 hover:bg-black/10 hover:text-[#171717]'
                : 'text-[#AFAFAF] hover:bg-[#414141] hover:text-[#F5F5F5]'
            }`}
          >
            <EditIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => deleteTask(task.id)}
            aria-label={`Delete "${task.title}"`}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              isCoral
                ? 'text-[#171717]/70 hover:bg-black/10 hover:text-[#171717]'
                : 'text-[#AFAFAF] hover:bg-[#414141] hover:text-[#E49585]'
            }`}
          >
            <TrashIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
