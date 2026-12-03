import { useEffect, useRef, useState } from 'react'
import { useTasks } from '../hooks/useTasks'
import {
  ChartIcon,
  ChevronDownIcon,
  CloseIcon,
  HomeIcon,
  PlusIcon,
  SearchIcon,
} from './Icons'

export default function TopNav() {
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    openCreateModal,
    reloadTasks,
    metrics,
  } = useTasks()

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  return (
    <header className="w-full rounded-[20px] bg-[#242424] px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 sm:gap-4"
        >
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium transition cursor-pointer ${
              activeTab === 'home'
                ? 'text-[#A9C9E8] bg-[#2E2E2E]'
                : 'text-[#AFAFAF] hover:text-[#F5F5F5] hover:bg-[#2E2E2E]/60'
            }`}
          >
            <HomeIcon className="w-4 h-4" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('statistics')}
            className={`inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium transition cursor-pointer ${
              activeTab === 'statistics'
                ? 'text-[#A9C9E8] bg-[#2E2E2E]'
                : 'text-[#AFAFAF] hover:text-[#F5F5F5] hover:bg-[#2E2E2E]/60'
            }`}
          >
            <ChartIcon className="w-4 h-4" />
            <span>Statistics</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-[#AFAFAF] hover:text-[#F5F5F5] hover:bg-[#2E2E2E]/60 transition cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span className="hidden xs:inline sm:inline">Add Task</span>
          </button>
        </nav>

        {/* Centered Brand Logo */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="order-first sm:order-none flex items-center gap-2 text-[#F5F5F5] cursor-pointer group"
          title="Prioritask Home"
        >
          <span className="relative inline-flex items-center justify-center text-2xl font-black tracking-tight leading-none">
            P
            <span className="absolute -top-0.5 -right-2 h-2 w-2 rounded-full bg-[#E49585]" />
          </span>
          <span className="text-sm font-semibold tracking-wide text-[#F5F5F5]/90 group-hover:text-white hidden md:inline ml-1">
            Prioritask
          </span>
        </button>

        {/* Right Search & User Profile Menu */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <div className="relative flex-1 sm:flex-none sm:w-52 md:w-60">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search tasks"
              className="w-full rounded-xl bg-[#343434] pl-3.5 pr-9 py-2 text-sm text-[#F5F5F5] placeholder-[#AFAFAF] outline-none border border-transparent focus:border-[#414141] transition"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#AFAFAF] hover:text-[#F5F5F5] cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            ) : (
              <SearchIcon className="w-4 h-4 text-[#AFAFAF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="inline-flex items-center gap-2 rounded-full bg-[#2E2E2E] hover:bg-[#383838] p-1 pr-2.5 transition cursor-pointer"
            >
              <span className="h-8 w-8 rounded-full bg-[#E49585] text-[#171717] text-xs font-bold flex items-center justify-center">
                PT
              </span>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[#AFAFAF]" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#242424] border border-[#414141] p-2 shadow-xl z-40"
              >
                <div className="px-3 py-2 border-b border-[#414141]/60">
                  <p className="text-sm font-semibold text-[#F5F5F5]">
                    Workspace Profile
                  </p>
                  <p className="text-xs text-[#AFAFAF] mt-0.5">
                    {metrics.activeCount} active · {metrics.completedCount}{' '}
                    completed
                  </p>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveTab('home')
                      setMenuOpen(false)
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-sm text-[#F5F5F5] hover:bg-[#292929] transition cursor-pointer"
                  >
                    Dashboard View
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveTab('statistics')
                      setMenuOpen(false)
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-sm text-[#F5F5F5] hover:bg-[#292929] transition cursor-pointer"
                  >
                    Productivity Statistics
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      openCreateModal()
                      setMenuOpen(false)
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-sm text-[#F5F5F5] hover:bg-[#292929] transition cursor-pointer"
                  >
                    Create New Task
                  </button>
                </div>

                <div className="pt-1 border-t border-[#414141]/60">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      reloadTasks()
                      setMenuOpen(false)
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[#9DDDD0] hover:bg-[#292929] transition cursor-pointer"
                  >
                    Sync with SQLite Backend
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
