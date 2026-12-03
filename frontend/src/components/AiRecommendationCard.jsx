import { useTasks } from '../hooks/useTasks'
import { formatShortDate } from '../services/taskStorage'
import { RefreshIcon, SparklesIcon } from './Icons'

export default function AiRecommendationCard() {
  const { aiState, loadingTasks, refreshAiRecommendation, openEditModal } =
    useTasks()
  const { loading, backendHealthy, topTask, checkedAt } = aiState

  const statusBadge = loadingTasks
    ? 'Loading Tasks'
    : !backendHealthy
      ? 'Backend Offline'
      : topTask
        ? 'Global Order Active'
        : 'Ready for Tasks'

  return (
    <section
      aria-label="Gemini AI Recommendation"
      className="rounded-[24px] bg-[#242424] border border-[#9DDDD0]/25 p-4 text-[#F5F5F5]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#9DDDD0]/15 text-[#9DDDD0]">
            <SparklesIcon className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F5] leading-tight">
              What Should I Do First?
            </h3>
            <p className="text-[11px] text-[#9DDDD0]">{statusBadge}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshAiRecommendation}
          disabled={loading}
          title="Re-evaluate global execution order with Gemini"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#414141] bg-[#292929] px-2.5 py-1 text-[11px] font-medium text-[#F5F5F5] hover:border-[#9DDDD0]/60 hover:text-[#9DDDD0] disabled:opacity-50 transition cursor-pointer"
        >
          <RefreshIcon className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Ordering' : 'Refresh'}</span>
        </button>
      </div>

      <div className="mt-3.5 space-y-2.5 rounded-2xl bg-[#292929] p-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[#AFAFAF]">
            #1 Recommended Task
          </span>
          {topTask ? (
            <button
              type="button"
              onClick={() => openEditModal(topTask)}
              className="mt-0.5 block w-full text-left text-sm font-medium text-[#F5F5F5] hover:text-[#9DDDD0] transition cursor-pointer truncate"
            >
              {topTask.title}
            </button>
          ) : (
            <p className="mt-0.5 text-sm font-medium text-[#AFAFAF]">
              {loadingTasks
                ? 'Loading tasks from SQLite...'
                : backendHealthy
                  ? 'No active tasks yet'
                  : 'Backend API unavailable'}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#414141]/50">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#AFAFAF] block">
              AI Priority
            </span>
            <span className="inline-flex items-center rounded-full bg-[#E49585]/15 px-2 py-0.5 text-[11px] font-medium text-[#E49585] mt-0.5">
              {topTask ? topTask.priority : 'None'}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-[#AFAFAF] block">
              Est. Duration
            </span>
            <span className="text-xs font-medium text-[#F5F5F5] mt-0.5 inline-block">
              {topTask?.estimatedDuration || '—'}
            </span>
          </div>
        </div>

        {topTask && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#414141]/50 text-[11px]">
            <span className="text-[#AFAFAF]">Suggested timing</span>
            <span className="font-medium text-[#F5F5F5] capitalize">
              {topTask.dueDate ? formatShortDate(topTask.dueDate) : 'Flexible'}
              {topTask.suggestedScheduleBlock &&
              topTask.suggestedScheduleBlock !== 'unscheduled'
                ? ` · ${topTask.suggestedScheduleBlock}`
                : ''}
            </span>
          </div>
        )}

        <div className="pt-1 border-t border-[#414141]/50">
          <span className="text-[10px] uppercase tracking-wider text-[#AFAFAF] block">
            Why Do This First
          </span>
          <p className="mt-0.5 text-xs leading-relaxed text-[#AFAFAF]">
            {topTask?.priorityReason ||
              (backendHealthy
                ? 'Add a natural-language task so Gemini can evaluate urgency, consequences, and global order.'
                : 'Start FastAPI on localhost:8000 with GEMINI_API_KEY configured.')}
          </p>
          {checkedAt && (
            <p className="mt-1 text-[10px] text-[#AFAFAF]/70">
              Globally ordered at {checkedAt}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
