import { useNavigate } from 'react-router-dom'
import { useTasks } from '../hooks/useTasks'
import { PRIORITIES, TASK_CATEGORIES } from '../services/taskStorage'
import AiRecommendationCard from './AiRecommendationCard'
import { ArrowRightIcon } from './Icons'

export default function StatisticsView() {
  const { tasks, metrics } = useTasks()
  const navigate = useNavigate()

  const categoryBreakdown = TASK_CATEGORIES.map((category) => {
    const items = tasks.filter((t) => t.category === category)
    const done = items.filter((t) => t.completed).length
    const rate = items.length > 0 ? Math.round((done / items.length) * 100) : 0
    return { category, total: items.length, done, rate }
  })

  const priorityBreakdown = PRIORITIES.map((priority) => {
    const items = tasks.filter((t) => t.priority === priority)
    const active = items.filter((t) => !t.completed).length
    return { priority, total: items.length, active }
  })

  return (
    <section
      aria-label="Productivity Statistics"
      className="flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F5F5F5]">
            Productivity Statistics
          </h1>
          <p className="text-sm text-[#AFAFAF] mt-0.5">
            Live task completion rate, weekly output, and category distribution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 rounded-full bg-[#242424] border border-[#414141] px-4 py-2 text-xs font-medium text-[#F5F5F5] hover:border-[#3861ff] transition cursor-pointer"
        >
          <span>Back to Dashboard</span>
          <ArrowRightIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[24px] bg-[#d6ff62] p-5 text-[#111310]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#171717]/75">
            All-Time Completion Rate
          </span>
          <p className="mt-2 text-4xl font-bold tracking-tight">
            {metrics.completionRate}%
          </p>
          <p className="mt-1 text-xs text-[#171717]/75">
            {metrics.completedCount} of {metrics.totalCount} total tasks done
          </p>
        </div>

        <div className="rounded-[24px] bg-[#3861ff] p-5 text-white">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#171717]/75">
            Active Workload
          </span>
          <p className="mt-2 text-4xl font-bold tracking-tight">
            {metrics.activeCount}
          </p>
          <p className="mt-1 text-xs text-[#171717]/75">
            {metrics.dueTodayCount} due today · {metrics.upcomingCount} upcoming
          </p>
        </div>

        <div className="rounded-[24px] bg-[#242725] border border-[#383c39] p-5 text-[#f5f7f2]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#171717]/75">
            Completed Tasks
          </span>
          <p className="mt-2 text-4xl font-bold tracking-tight">
            {metrics.completedCount}
          </p>
          <p className="mt-1 text-xs text-[#171717]/75">
            Across Work, Personal, Health & Family
          </p>
        </div>
      </div>

      {/* Weekly Chart + Category Breakdown + AI Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 rounded-[24px] bg-[#242424] p-5">
          <h2 className="text-lg font-bold text-[#F5F5F5]">
            7-Day Completion Trend
          </h2>
          <p className="text-xs text-[#AFAFAF] mt-0.5">
            Daily completion percentage across your current week
          </p>

          <div className="mt-6 grid grid-cols-7 gap-2.5 items-end">
            {metrics.weeklyBars.map((bar) => {
              const heightPct =
                bar.total === 0 ? 10 : Math.max(18, bar.percentage)
              return (
                <div key={bar.dateKey} className="flex flex-col items-center gap-2">
                  <span className="text-[11px] text-[#AFAFAF] tabular-nums">
                    {bar.percentage}%
                  </span>
                  <div className="w-full h-32 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[30px] rounded-lg ${
                        bar.isCurrent
                          ? 'bg-[#F5F5F5]'
                          : bar.total === 0
                            ? 'bg-[#343434]'
                            : 'bar-hatched'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] text-[#AFAFAF] whitespace-nowrap">
                    {bar.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-[24px] bg-[#242424] p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#F5F5F5]">
              By Category & Priority
            </h2>
            <p className="text-xs text-[#AFAFAF] mt-0.5">
              Completion distribution across areas
            </p>
          </div>

          <div className="space-y-3">
            {categoryBreakdown.map((item) => (
              <div key={item.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#F5F5F5]">
                    {item.category}
                  </span>
                  <span className="text-[#AFAFAF] tabular-nums">
                    {item.done}/{item.total} ({item.rate}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#343434] overflow-hidden">
                  <div
                    style={{ width: `${item.rate}%` }}
                    className="h-full rounded-full bg-[#d6ff62] transition-all duration-300"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#414141]/60 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {priorityBreakdown.map((p) => (
              <div
                key={p.priority}
                className="rounded-2xl bg-[#292929] p-3 text-center"
              >
                <p className="text-[11px] text-[#AFAFAF]">{p.priority}</p>
                <p className="text-lg font-bold text-[#F5F5F5] mt-0.5 tabular-nums">
                  {p.active}
                </p>
                <p className="text-[10px] text-[#AFAFAF]">active</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3">
          <AiRecommendationCard />
        </div>
      </div>
    </section>
  )
}
