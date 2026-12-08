import { useMemo } from 'react'
import { useTasks } from '../hooks/useTasks'
import {
  formatShortDate,
  TIME_PERIODS,
} from '../services/taskStorage'
import { CheckCircleIcon, EditIcon, PlusIcon, SparklesIcon } from './Icons'

export default function CalendarPanel() {
  const {
    filteredTasks,
    weekDays,
    selectedDate,
    setSelectedDate,
    selectedEventId,
    setSelectedEventId,
    toggleTask,
    openCreateModal,
    openEditModal,
  } = useTasks()

  const scheduledForDate = useMemo(() => {
    return filteredTasks
      .filter((task) => task.dueDate === selectedDate)
      .sort((a, b) => {
        if (a.aiOrder != null && b.aiOrder != null) return a.aiOrder - b.aiOrder
        if (a.aiOrder != null) return -1
        if (b.aiOrder != null) return 1
        return a.id - b.id
      })
  }, [filteredTasks, selectedDate])

  const flexibleForDate = useMemo(
    () =>
      scheduledForDate.filter(
        (task) =>
          task.suggestedScheduleBlock === 'flexible' ||
          task.suggestedScheduleBlock === 'unscheduled'
      ),
    [scheduledForDate]
  )

  const activeEventId = useMemo(() => {
    if (scheduledForDate.some((t) => t.id === selectedEventId)) {
      return selectedEventId
    }
    return scheduledForDate[0]?.id ?? null
  }, [scheduledForDate, selectedEventId])

  return (
    <aside
      aria-label="Calendar and AI Schedule"
      className="rounded-[24px] bg-[#242424] p-5 text-[#F5F5F5] flex flex-col gap-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#F5F5F5]">
            Calendar
          </h2>
          <p className="text-xs text-[#AFAFAF] mt-0.5">
            AI-suggested schedule · {formatShortDate(selectedDate)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          aria-label="Add task for Gemini scheduling"
          className="h-11 w-11 shrink-0 rounded-full bg-[#d6ff62] text-[#111310] flex items-center justify-center hover:bg-[#e3ff91] transition cursor-pointer"
        >
          <PlusIcon className="w-5 h-5" />
        </button>
      </div>

      {/* 7-Day Weekly Date Selector */}
      <div className="grid grid-cols-7 gap-1 border-b border-[#414141]/60 pb-1">
        {weekDays.map((day) => {
          const isSelected = day.dateKey === selectedDate
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => setSelectedDate(day.dateKey)}
              className="flex flex-col items-center py-2 px-1 rounded-xl hover:bg-[#292929] transition relative cursor-pointer"
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected ? 'text-[#F5F5F5]' : 'text-[#AFAFAF]'
                }`}
              >
                {day.weekday}
              </span>
              <span
                className={`mt-1 text-sm font-bold tabular-nums ${
                  isSelected ? 'text-[#F5F5F5]' : 'text-[#AFAFAF]'
                }`}
              >
                {day.dayNumber}
              </span>
              {isSelected && (
                <span className="mt-1.5 h-0.5 w-8 rounded-full bg-[#3861ff]" />
              )}
            </button>
          )
        })}
      </div>

      {/* Morning / Afternoon / Evening Sections */}
      <div className="flex flex-col gap-4">
        {TIME_PERIODS.map((period) => {
          const periodTasks = scheduledForDate.filter(
            (task) => task.suggestedScheduleBlock === period.id
          )

          return (
            <div key={period.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#AFAFAF]">
                  {period.label}
                </h3>
                <span className="text-[11px] text-[#AFAFAF]/75">
                  {periodTasks.length}
                </span>
              </div>

              {periodTasks.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {periodTasks.map((event) => {
                    const isHighlighted = event.id === activeEventId

                    return (
                      <div
                        key={event.id}
                        onClick={() => setSelectedEventId(event.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setSelectedEventId(event.id)
                          }
                        }}
                        className={`rounded-2xl p-3.5 transition cursor-pointer flex gap-3 ${
                          isHighlighted
                            ? 'bg-[#d6ff62] text-[#111310]'
                            : 'bg-[#2F2F2F] hover:bg-[#353535] text-[#F5F5F5]'
                        }`}
                      >
                        {/* Left Metadata Column */}
                        <div className="w-[82px] shrink-0 flex flex-col justify-between gap-2">
                          <div>
                            <span
                              className={`text-xs font-semibold block ${
                                isHighlighted
                                  ? 'text-[#171717]'
                                  : 'text-[#F5F5F5]'
                              }`}
                            >
                              {event.estimatedDuration || period.label}
                            </span>
                            <span
                              className={`text-[10px] capitalize ${
                                isHighlighted
                                  ? 'text-[#171717]/75'
                                  : 'text-[#AFAFAF]'
                              }`}
                            >
                              {event.scheduleConfidence}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1">
                            <span
                              className={`self-start rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                isHighlighted
                                  ? 'bg-white/30 text-[#171717]'
                                  : 'bg-[#414141] text-[#F5F5F5]'
                              }`}
                            >
                              {event.category}
                            </span>
                            <span
                              className={`self-start inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isHighlighted
                                  ? 'bg-[#171717]/15 text-[#171717]'
                                  : 'bg-[#d6ff62]/15 text-[#d6ff62]'
                              }`}
                            >
                              <SparklesIcon className="w-2.5 h-2.5" />
                              <span>{event.priority}</span>
                            </span>
                          </div>
                        </div>

                        {/* Divider + Task Content */}
                        <div
                          className={`flex-1 min-w-0 pl-3 border-l ${
                            isHighlighted
                              ? 'border-[#171717]/15'
                              : 'border-[#414141]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleTask(event.id)
                                }}
                                aria-label={
                                  event.completed
                                    ? `Mark "${event.title}" incomplete`
                                    : `Mark "${event.title}" complete`
                                }
                                className="mt-0.5 shrink-0 cursor-pointer"
                              >
                                <CheckCircleIcon
                                  checked={event.completed}
                                  dark={isHighlighted}
                                  className="w-4 h-4"
                                />
                              </button>
                              <p
                                className={`text-sm font-medium leading-snug ${
                                  event.completed
                                    ? 'line-through opacity-75'
                                    : ''
                                }`}
                              >
                                {event.aiOrder != null && !event.completed
                                  ? `#${event.aiOrder} `
                                  : ''}
                                {event.title}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                openEditModal(event)
                              }}
                              aria-label={`Edit "${event.title}"`}
                              className={`p-1 rounded-lg shrink-0 transition cursor-pointer ${
                                isHighlighted
                                  ? 'text-[#171717]/70 hover:bg-black/10 hover:text-[#171717]'
                                  : 'text-[#AFAFAF] hover:bg-[#414141] hover:text-[#F5F5F5]'
                              }`}
                            >
                              <EditIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {event.priorityReason && (
                            <p
                              className={`mt-2 text-xs leading-snug ${
                                isHighlighted
                                  ? 'text-[#171717]/80'
                                  : 'text-[#AFAFAF]'
                              }`}
                            >
                              {event.priorityReason}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#292929] px-3.5 py-2.5 text-xs text-[#AFAFAF]/80">
                  No {period.label.toLowerCase()} suggestions
                </div>
              )}
            </div>
          )
        })}

        {flexibleForDate.length > 0 && (
          <div className="flex flex-col gap-2 pt-1 border-t border-[#414141]/50">
            <h3 className="text-xs font-medium text-[#AFAFAF]">
              Flexible Timing ({flexibleForDate.length})
            </h3>
            <div className="flex flex-col gap-1.5">
              {flexibleForDate.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="w-full text-left rounded-xl bg-[#292929] hover:bg-[#333333] px-3 py-2 text-xs text-[#F5F5F5] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{item.title}</span>
                  <span className="text-[10px] text-[#d6ff62] shrink-0">
                    {item.priority}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
