import { useMemo } from 'react'
import { useTasks } from '../hooks/useTasks'
import {
  CATEGORIES,
  formatUpcomingHeading,
} from '../services/taskStorage'
import { PlusIcon, SparklesIcon } from './Icons'
import TaskRow from './TaskRow'

function sortByAiOrder(list) {
  return [...list].sort((a, b) => {
    if (a.aiOrder != null && b.aiOrder != null) return a.aiOrder - b.aiOrder
    if (a.aiOrder != null) return -1
    if (b.aiOrder != null) return 1
    return a.id - b.id
  })
}

export default function CenterTasksColumn() {
  const {
    filteredTasks,
    categoryCounts,
    selectedCategory,
    setSelectedCategory,
    todayKey,
    openCreateModal,
    openEditModal,
    loadingTasks,
    aiState,
  } = useTasks()

  const activeTasks = useMemo(
    () => sortByAiOrder(filteredTasks.filter((t) => !t.completed)),
    [filteredTasks]
  )

  const completedTasks = useMemo(
    () => filteredTasks.filter((t) => t.completed),
    [filteredTasks]
  )

  const todayRecommended = useMemo(
    () =>
      activeTasks.filter(
        (task) =>
          task.requiresImmediateAttention ||
          (task.dueDate && task.dueDate <= todayKey)
      ),
    [activeTasks, todayKey]
  )

  const upcomingGrouped = useMemo(() => {
    const future = activeTasks.filter(
      (task) =>
        !task.requiresImmediateAttention &&
        task.dueDate &&
        task.dueDate > todayKey
    )

    const groups = new Map()
    future.forEach((task) => {
      if (!groups.has(task.dueDate)) {
        groups.set(task.dueDate, [])
      }
      groups.get(task.dueDate).push(task)
    })
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [activeTasks, todayKey])

  const tasksThatCanWait = useMemo(
    () =>
      activeTasks.filter(
        (task) => !task.requiresImmediateAttention && !task.dueDate
      ),
    [activeTasks]
  )

  const upcomingCount = upcomingGrouped.reduce(
    (sum, [, items]) => sum + items.length,
    0
  )

  const firstTask = aiState.topTask

  return (
    <section aria-label="My Tasks" className="flex flex-col gap-4 min-w-0">
      {/* Header + Add Task Button */}
      <div className="flex items-center justify-between gap-3 px-1">
        <h1 className="text-[26px] font-bold tracking-tight text-[#F5F5F5]">
          My Tasks
        </h1>
        <button
          type="button"
          onClick={() => openCreateModal()}
          aria-label="Add new task"
          className="h-11 w-11 shrink-0 rounded-full bg-[#F5F5F5] text-[#171717] flex items-center justify-center hover:bg-white transition cursor-pointer"
        >
          <PlusIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Category Filter Pills (AI-assigned categories) */}
      <div className="flex flex-wrap items-center gap-2 px-0.5">
        {CATEGORIES.map((category) => {
          const isActive = selectedCategory === category
          const count = categoryCounts[category] ?? 0
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium border transition cursor-pointer ${
                isActive
                  ? 'border-[#F5F5F5] text-[#F5F5F5] bg-[#242424]'
                  : 'border-[#414141] text-[#AFAFAF] hover:border-[#707070] hover:text-[#F5F5F5]'
              }`}
            >
              {category === 'All' ? `All (${count})` : category}
            </button>
          )
        })}
      </div>

      {/* TODAY'S RECOMMENDED TASKS (Coral / Salmon, ordered by Gemini ai_order) */}
      <div
        id="today-section"
        className="rounded-[24px] bg-[#E49585] p-5 text-[#171717]"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#171717]">
              Today&apos;s Recommended Tasks
            </h2>
            <p className="text-[11px] font-medium text-[#171717]/75">
              Ordered by Gemini global priority
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#171717]/80">
            <button
              type="button"
              onClick={() => openCreateModal()}
              aria-label="Add natural language task"
              className="p-1 rounded-full hover:bg-black/10 transition cursor-pointer"
            >
              <PlusIcon className="w-4 h-4 text-[#171717]" />
            </button>
            <span className="tabular-nums">{todayRecommended.length}</span>
          </div>
        </div>

        {/* What Should I Do First? explanation banner */}
        {firstTask && (
          <button
            type="button"
            onClick={() => openEditModal(firstTask)}
            className="w-full text-left mb-3 rounded-2xl bg-[#171717] text-[#F5F5F5] px-3.5 py-2.5 hover:opacity-95 transition cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9DDDD0]">
                <SparklesIcon className="w-3.5 h-3.5" />
                <span>What should I do first?</span>
              </span>
              <span className="rounded-full bg-[#E49585] px-2 py-0.5 text-[10px] font-bold text-[#171717]">
                #1 · {firstTask.priority}
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-[#F5F5F5] truncate">
              {firstTask.title}
            </p>
            {firstTask.priorityReason && (
              <p className="mt-0.5 text-[11px] leading-snug text-[#AFAFAF]">
                {firstTask.priorityReason}
              </p>
            )}
          </button>
        )}

        <div className="flex flex-col gap-2">
          {loadingTasks ? (
            <p className="rounded-2xl bg-black/5 px-4 py-5 text-center text-sm font-medium text-[#171717]/75">
              Loading tasks from SQLite...
            </p>
          ) : todayRecommended.length > 0 ? (
            todayRecommended.map((task) => (
              <TaskRow key={task.id} task={task} variant="coral" />
            ))
          ) : (
            <div className="rounded-2xl bg-black/5 px-4 py-5 text-center">
              <p className="text-sm font-medium text-[#171717]/75">
                No urgent tasks for today yet.
              </p>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#171717] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F5] hover:opacity-90 transition cursor-pointer"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add Natural-Language Task</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* UPCOMING TASKS (Suggested future dates grouped chronologically) */}
      <div
        id="upcoming-section"
        className="rounded-[24px] bg-[#242424] p-5 text-[#F5F5F5]"
      >
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h2 className="text-lg font-bold tracking-tight text-[#F5F5F5]">
            Upcoming Tasks
          </h2>
          <span className="text-xs font-medium text-[#AFAFAF] tabular-nums">
            {upcomingCount}
          </span>
        </div>

        {upcomingGrouped.length > 0 ? (
          <div className="flex flex-col gap-4">
            {upcomingGrouped.map(([dateKey, items]) => (
              <div key={dateKey} className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#AFAFAF]">
                    {formatUpcomingHeading(dateKey)}
                  </span>
                  <span className="text-[11px] text-[#AFAFAF] tabular-nums">
                    {items.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {items.map((task) => (
                    <TaskRow key={task.id} task={task} variant="dark" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-[#292929] px-4 py-4 text-xs text-[#AFAFAF] text-center">
            No upcoming scheduled tasks beyond today.
          </p>
        )}
      </div>

      {/* TASKS THAT CAN WAIT (Unscheduled / Flexible without forced deadlines) */}
      <div className="rounded-[24px] bg-[#242424] p-5 text-[#F5F5F5]">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#F5F5F5]">
              Tasks That Can Wait
            </h2>
            <p className="text-[11px] text-[#AFAFAF]">
              Flexible or undated tasks without immediate urgency
            </p>
          </div>
          <span className="text-xs font-medium text-[#AFAFAF] tabular-nums">
            {tasksThatCanWait.length}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {tasksThatCanWait.length > 0 ? (
            tasksThatCanWait.map((task) => (
              <TaskRow key={task.id} task={task} variant="dark" />
            ))
          ) : (
            <p className="rounded-2xl bg-[#292929] px-4 py-4 text-xs text-[#AFAFAF] text-center">
              No flexible backlog tasks right now.
            </p>
          )}
        </div>
      </div>

      {/* COMPLETED TASKS */}
      {completedTasks.length > 0 && (
        <div className="rounded-[24px] bg-[#242424] p-5 text-[#F5F5F5]">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="text-lg font-bold tracking-tight text-[#F5F5F5]">
              Completed Tasks
            </h2>
            <span className="text-xs font-medium text-[#9DDDD0] tabular-nums">
              {completedTasks.length}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {completedTasks.map((task) => (
              <TaskRow key={task.id} task={task} variant="dark" />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
