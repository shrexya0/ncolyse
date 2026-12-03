import tasksBanner from '../assets/tasks-banner.jpg'
import { useTasks } from '../hooks/useTasks'
import AiRecommendationCard from './AiRecommendationCard'
import { ArrowRightIcon, InboxIcon } from './Icons'

export default function LeftSidebarCards({ onScrollToSection }) {
  const {
    metrics,
    loadingTasks,
    setActiveTab,
    setSelectedCategory,
    setSelectedDate,
    tomorrowKey,
  } = useTasks()

  return (
    <aside className="flex flex-col gap-4">
      {/* Active task summary */}
      <div className="rounded-[24px] overflow-hidden bg-[#9DDDD0] text-[#171717]">
        <div className="h-32 sm:h-36 w-full overflow-hidden bg-[#E9E2D8]">
          <img
            src={tasksBanner}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#171717]">
              Active Tasks
            </h2>
            <p className="mt-1 text-4xl font-bold leading-none tracking-tight text-[#171717]">
              {loadingTasks ? '—' : String(metrics.activeCount).padStart(2, '0')}
            </p>
            <p className="mt-1 text-xs font-medium text-[#171717]/70">
              {loadingTasks
                ? 'Loading tasks'
                : `${metrics.pendingCount} pending · ${metrics.inProgressCount} in progress`}
            </p>
          </div>

          <button
            type="button"
            aria-label="View all tasks"
            onClick={() => {
              setActiveTab('home')
              setSelectedCategory('All')
              onScrollToSection?.('today-section')
            }}
            className="h-10 w-10 shrink-0 rounded-full border border-[#171717]/25 flex items-center justify-center text-[#171717] hover:bg-[#171717]/10 transition cursor-pointer"
          >
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Upcoming tasks within the next seven days */}
      <div className="rounded-[24px] bg-[#A9C9E8] p-4 text-[#171717] flex items-center justify-between gap-3">
        <div>
          <InboxIcon className="w-5 h-5 text-[#171717]/85 mb-2" />
          <h2 className="text-lg font-bold tracking-tight text-[#171717]">
            Upcoming
          </h2>
          <p className="mt-0.5 text-4xl font-bold leading-none tracking-tight">
            {loadingTasks ? '—' : String(metrics.upcomingCount).padStart(2, '0')}
          </p>
          <p className="mt-1 text-xs font-medium text-[#171717]/75">
            Due soon · Next 7 days
          </p>
        </div>

        <button
          type="button"
          aria-label="View upcoming tasks"
          onClick={() => {
            setActiveTab('home')
            setSelectedDate(tomorrowKey)
            onScrollToSection?.('upcoming-section')
          }}
          className="h-10 w-10 shrink-0 rounded-full border border-[#171717]/25 flex items-center justify-center text-[#171717] hover:bg-[#171717]/10 transition cursor-pointer"
        >
          <ArrowRightIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Weekly productivity from tasks scheduled this week */}
      <div className="rounded-[24px] bg-[#242424] p-5 text-[#F5F5F5]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[44px] leading-none font-bold tracking-tight text-[#9DDDD0]">
              {loadingTasks ? '—' : `${metrics.weeklyCompletionRate}%`}
            </p>
            <p className="text-xs text-[#AFAFAF] mt-2">
              Tasks due this week ({metrics.weeklyCompletedCount}/
              {metrics.weeklyTaskCount} completed)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('statistics')}
            className="text-[11px] font-medium text-[#AFAFAF] hover:text-[#F5F5F5] underline underline-offset-4 cursor-pointer"
          >
            Details
          </button>
        </div>

        {/* Weekly Mini Bar Chart */}
        <div className="mt-5 grid grid-cols-7 gap-2 items-end">
          {metrics.weeklyBars.map((bar) => {
            const heightPct =
              bar.total === 0 ? 10 : Math.max(18, bar.percentage)
            return (
              <button
                key={bar.dateKey}
                type="button"
                onClick={() => setSelectedDate(bar.dateKey)}
                title={`${bar.label}: ${bar.completed}/${bar.total} completed (${bar.percentage}%)`}
                className="flex flex-col items-center gap-1.5 group cursor-pointer"
              >
                <span className="text-[10px] text-[#AFAFAF] group-hover:text-[#F5F5F5] tabular-nums">
                  {bar.percentage}%
                </span>
                <div className="w-full h-20 flex items-end justify-center">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[26px] rounded-lg transition-all duration-300 ${
                      bar.isCurrent
                        ? 'bg-[#F5F5F5]'
                        : bar.total === 0
                          ? 'bg-[#343434]'
                          : 'bar-hatched group-hover:opacity-90'
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] font-medium whitespace-nowrap ${
                    bar.isCurrent ? 'text-[#F5F5F5]' : 'text-[#AFAFAF]'
                  }`}
                >
                  {bar.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Gemini AI recommendation */}
      <AiRecommendationCard />
    </aside>
  )
}
