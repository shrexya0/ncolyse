import { useState } from 'react'
import { useTasks } from '../hooks/useTasks'
import { formatShortDate } from '../services/taskStorage'
import { CloseIcon, SparklesIcon, TrashIcon } from './Icons'

const PRIORITY_BADGE_COLORS = {
  Critical: 'bg-[#ff806b] text-[#171717]',
  High: 'bg-[#3861ff]/20 text-[#a8b9ff]',
  Medium: 'bg-[#b8c2b9]/15 text-[#c2cbc3]',
  Low: 'bg-[#d6ff62]/15 text-[#d6ff62]',
}

function TaskModalForm({
  mode,
  task,
  closeModal,
  addTask,
  updateTask,
  deleteTask,
}) {
  const [title, setTitle] = useState(mode === 'edit' && task ? task.title : '')
  const [description, setDescription] = useState(
    mode === 'edit' && task ? task.description : ''
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Please describe your task.')
      return
    }

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
    }

    setSubmitting(true)
    setError('')
    try {
      if (mode === 'edit' && task) {
        await updateTask(task.id, payload)
      } else {
        await addTask(payload)
      }
      closeModal()
    } catch (err) {
      setError(
        err.message ||
          'Gemini AI could not analyze this task right now. Please retry.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!task) return
    setSubmitting(true)
    setError('')
    try {
      await deleteTask(task.id)
      closeModal()
    } catch (err) {
      setError(err.message || 'Unable to delete task.')
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? 'Task details and edit' : 'Create AI task'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={() => !submitting && closeModal()}
    >
      <div
        className="w-full max-w-md rounded-[24px] bg-[#242424] border border-[#414141] p-6 text-[#F5F5F5] max-h-[92vh] overflow-y-auto custom-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#F5F5F5]">
            {mode === 'edit' ? 'Task Details & Context' : 'New Task'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={closeModal}
            aria-label="Close modal"
            className="h-8 w-8 rounded-full bg-[#292929] text-[#AFAFAF] hover:text-[#F5F5F5] disabled:opacity-50 flex items-center justify-center cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-[#AFAFAF] mb-1.5">
              Task Description
            </label>
            <input
              type="text"
              id="task-title"
              autoFocus
              disabled={submitting}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                if (error) setError('')
              }}
              placeholder="e.g., Buy a pen for my exam today"
              className="w-full rounded-xl bg-[#292929] border border-[#414141] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#AFAFAF]/60 outline-none focus:border-[#d6ff62] disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="task-context" className="block text-xs font-medium text-[#AFAFAF] mb-1.5">
              Additional Context (Optional)
            </label>
            <textarea
              rows={3}
              id="task-context"
              disabled={submitting}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details, dependencies, or constraints (e.g., exam starts at 2pm, shop closes early)..."
              className="w-full rounded-xl bg-[#292929] border border-[#414141] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder-[#AFAFAF]/60 outline-none focus:border-[#d6ff62] resize-none disabled:opacity-60"
            />
          </div>

          {/* Gemini AI Task Manager Box */}
          <div className="rounded-2xl bg-[#292929] border border-[#414141] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#d6ff62]/15 text-[#d6ff62]">
                  <SparklesIcon className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-semibold text-[#F5F5F5]">
                  Gemini AI Task Manager
                </span>
              </div>

              {mode === 'edit' && task?.priority && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    PRIORITY_BADGE_COLORS[task.priority] ||
                    PRIORITY_BADGE_COLORS.Medium
                  }`}
                >
                  {task.priority}
                </span>
              )}
            </div>

            {mode === 'edit' && task ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-[#242424] px-2.5 py-1.5">
                    <span className="text-[#AFAFAF] block">AI Category</span>
                    <span className="font-semibold text-[#F5F5F5]">
                      {task.category}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#242424] px-2.5 py-1.5">
                    <span className="text-[#AFAFAF] block">Est. Duration</span>
                    <span className="font-semibold text-[#F5F5F5]">
                      {task.estimatedDuration || '—'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#242424] px-2.5 py-1.5">
                    <span className="text-[#AFAFAF] block">
                      Suggested Timing
                    </span>
                    <span className="font-semibold text-[#F5F5F5] capitalize">
                      {task.dueDate ? formatShortDate(task.dueDate) : 'No deadline'}
                      {task.suggestedScheduleBlock &&
                      task.suggestedScheduleBlock !== 'unscheduled'
                        ? ` · ${task.suggestedScheduleBlock}`
                        : ''}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#242424] px-2.5 py-1.5">
                    <span className="text-[#AFAFAF] block">
                      Execution Rank
                    </span>
                    <span className="font-semibold text-[#d6ff62]">
                      {task.aiOrder ? `#${task.aiOrder} in queue` : task.status}
                      {task.scheduleConfidence
                        ? ` (${task.scheduleConfidence})`
                        : ''}
                    </span>
                  </div>
                </div>

                {task.priorityReason && (
                  <p className="text-xs leading-relaxed text-[#AFAFAF]">
                    {task.priorityReason}
                  </p>
                )}

                {task.clarificationQuestion && (
                  <div className="rounded-xl border border-[#3861ff]/30 bg-[#3861ff]/10 px-3 py-2 text-xs text-[#a8b9ff]">
                    <span className="font-semibold">Clarification helpful: </span>
                    {task.clarificationQuestion}
                  </div>
                )}

                <p className="text-[11px] text-[#d6ff62]/80">
                  Updating your task or adding context automatically
                  re-evaluates priority, schedule, and global order via Gemini.
                </p>
              </>
            ) : (
              <p className="text-xs leading-relaxed text-[#AFAFAF]">
                Just describe your task naturally. Gemini automatically assigns
                category, priority, duration, suggested timing, and global
                execution order against your pending tasks.
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#ff806b]/50 bg-[#ff806b]/10 px-3.5 py-2.5 text-xs text-[#ff9a89]"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {mode === 'edit' && task ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#292929] border border-[#414141] px-3.5 py-2 text-xs font-semibold text-[#ff9a89] hover:bg-[#333333] disabled:opacity-50 transition cursor-pointer"
              >
                <TrashIcon className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={closeModal}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#AFAFAF] hover:text-[#F5F5F5] disabled:opacity-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#d6ff62] px-5 py-2 text-sm font-semibold text-[#111310] hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
              >
                {submitting
                  ? 'Gemini Analyzing...'
                  : error
                    ? mode === 'edit'
                      ? 'Retry Update'
                      : 'Retry Create'
                    : mode === 'edit'
                      ? 'Save & Re-evaluate'
                      : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function TaskModal() {
  const { modalState, closeModal, addTask, updateTask, deleteTask } = useTasks()
  const { isOpen, mode, task } = modalState

  if (!isOpen) return null

  const formKey =
    mode === 'edit' && task
      ? `edit-${task.id}-${task.updatedAt || ''}`
      : 'create-natural-task'

  return (
    <TaskModalForm
      key={formKey}
      mode={mode}
      task={task}
      closeModal={closeModal}
      addTask={addTask}
      updateTask={updateTask}
      deleteTask={deleteTask}
    />
  )
}
