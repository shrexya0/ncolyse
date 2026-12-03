import CalendarPanel from '../components/CalendarPanel'
import CenterTasksColumn from '../components/CenterTasksColumn'
import LeftSidebarCards from '../components/LeftSidebarCards'
import StatisticsView from '../components/StatisticsView'
import TaskModal from '../components/TaskModal'
import TopNav from '../components/TopNav'
import { useTasks } from '../hooks/useTasks'

export default function DashboardPage() {
  const { activeTab, apiError, reloadTasks } = useTasks()

  function handleScrollToSection(sectionId) {
    setTimeout(() => {
      const el = document.getElementById(sectionId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 50)
  }

  return (
    <div className="min-h-screen bg-dot-matrix text-[#F5F5F5] px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-[1380px] flex flex-col gap-5">
        <TopNav />

        {apiError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#E49585]/40 bg-[#242424] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#E49585]"
          >
            <span>{apiError}</span>
            <button
              type="button"
              onClick={reloadTasks}
              className="rounded-full bg-[#E49585] px-3 py-1 text-xs font-semibold text-[#171717] hover:opacity-90 transition cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        )}

        {activeTab === 'statistics' ? (
          <StatisticsView />
        ) : (
          <main className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-5 lg:col-span-3">
              <LeftSidebarCards onScrollToSection={handleScrollToSection} />
            </div>

            <div className="md:col-span-7 lg:col-span-5 min-w-0">
              <CenterTasksColumn />
            </div>

            <div className="md:col-span-12 lg:col-span-4 min-w-0">
              <CalendarPanel />
            </div>
          </main>
        )}
      </div>

      <TaskModal />
    </div>
  )
}
