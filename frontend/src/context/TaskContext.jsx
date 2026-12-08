import { useCallback, useEffect, useMemo, useState } from 'react'
import { checkBackendHealth, selectTopGeminiTask } from '../services/aiService'
import {
  createTaskApi,
  deleteTaskApi,
  fetchTasksApi,
  reprioritizeTasksApi,
  updateTaskApi,
} from '../services/taskApi'
import {
  addDays,
  getWeekDays,
  parseDateKey,
  toDateKey,
} from '../services/taskStorage'
import { TaskContext } from './taskContextObject'

export function TaskProvider({ children }) {
  const [tasks, setTasks] = useState([])
  const [loadingTasks, setLoadingTasks] = useState(true)
  const [apiError, setApiError] = useState('')
  const [activeTab, setActiveTab] = useState('home')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')

  const [referenceDate] = useState(() => new Date())
  const todayKey = useMemo(() => toDateKey(referenceDate), [referenceDate])
  const tomorrowKey = useMemo(
    () => toDateKey(addDays(referenceDate, 1)),
    [referenceDate]
  )
  const nextWeekKey = useMemo(
    () => toDateKey(addDays(referenceDate, 7)),
    [referenceDate]
  )
  const weekDays = useMemo(() => getWeekDays(referenceDate), [referenceDate])

  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [selectedEventId, setSelectedEventId] = useState(null)

  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'create',
    task: null,
  })

  const [backendHealthy, setBackendHealthy] = useState(true)
  const [aiRefreshing, setAiRefreshing] = useState(false)
  const [aiCheckedAt, setAiCheckedAt] = useState(null)

  const reloadTasks = useCallback(async () => {
    setLoadingTasks(true)
    setApiError('')
    try {
      const loaded = await fetchTasksApi()
      setTasks(loaded)
      setBackendHealthy(true)
    } catch (err) {
      setBackendHealthy(false)
      setApiError(
        err.message || 'Unable to connect to FastAPI backend at localhost:8000.'
      )
    } finally {
      setLoadingTasks(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchTasksApi()
      .then((loaded) => {
        if (cancelled) return
        setTasks(loaded)
        setBackendHealthy(true)
        setApiError('')
      })
      .catch((err) => {
        if (cancelled) return
        setBackendHealthy(false)
        setApiError(
          err.message || 'Unable to connect to FastAPI backend at localhost:8000.'
        )
      })
      .finally(() => {
        if (!cancelled) setLoadingTasks(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const addTask = useCallback(
    async (input) => {
      const created = await createTaskApi(input)
      // Refresh this account's ordered task list returned by SQLite + Gemini
      const ordered = await fetchTasksApi()
      setTasks(ordered)
      setBackendHealthy(true)
      setApiError('')
      if (created.dueDate) {
        setSelectedDate(created.dueDate)
        setSelectedEventId(created.id)
      }
      return created
    },
    []
  )

  const updateTask = useCallback(async (id, updates) => {
    const updated = await updateTaskApi(id, updates)
    const ordered = await fetchTasksApi()
    setTasks(ordered)
    setBackendHealthy(true)
    setApiError('')
    return updated
  }, [])

  const deleteTask = useCallback(async (id) => {
    await deleteTaskApi(id)
    const ordered = await fetchTasksApi()
    setTasks(ordered)
    setApiError('')
  }, [])

  const toggleTask = useCallback(
    async (id) => {
      const target = tasks.find((t) => t.id === id)
      if (!target) return
      const nextStatus = target.completed ? 'Pending' : 'Completed'
      try {
        await updateTaskApi(id, { status: nextStatus })
        const ordered = await fetchTasksApi()
        setTasks(ordered)
        setApiError('')
      } catch (err) {
        setApiError(err.message || 'Failed to update task status.')
      }
    },
    [tasks]
  )

  const openCreateModal = useCallback(() => {
    setModalState({
      isOpen: true,
      mode: 'create',
      task: null,
    })
  }, [])

  const openEditModal = useCallback((task) => {
    setModalState({
      isOpen: true,
      mode: 'edit',
      task,
    })
  }, [])

  const closeModal = useCallback(() => {
    setModalState({
      isOpen: false,
      mode: 'create',
      task: null,
    })
  }, [])

  const refreshAiRecommendation = useCallback(async () => {
    setAiRefreshing(true)
    try {
      const healthy = await checkBackendHealth()
      setBackendHealthy(healthy)
      if (healthy) {
        const ordered = await reprioritizeTasksApi()
        setTasks(ordered)
        setApiError('')
      } else {
        setApiError('Backend API unavailable. Check your connection and retry.')
      }
    } catch (err) {
      setApiError(err.message || "Failed to re-evaluate this account's task priorities.")
    } finally {
      setAiCheckedAt(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      )
      setAiRefreshing(false)
    }
  }, [])

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesCategory =
        selectedCategory === 'All' || task.category === selectedCategory
      const matchesQuery =
        !query ||
        task.title.toLowerCase().includes(query) ||
        (task.description && task.description.toLowerCase().includes(query)) ||
        (task.priorityReason &&
          task.priorityReason.toLowerCase().includes(query)) ||
        task.category.toLowerCase().includes(query)
      return matchesCategory && matchesQuery
    })
  }, [tasks, selectedCategory, searchQuery])

  const categoryCounts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const queryMatched = tasks.filter((task) => {
      if (!query) return true
      return (
        task.title.toLowerCase().includes(query) ||
        (task.description && task.description.toLowerCase().includes(query)) ||
        (task.priorityReason &&
          task.priorityReason.toLowerCase().includes(query)) ||
        task.category.toLowerCase().includes(query)
      )
    })
    return queryMatched.reduce(
      (acc, task) => {
        acc.All += 1
        acc[task.category] = (acc[task.category] || 0) + 1
        return acc
      },
      { All: 0, Work: 0, Personal: 0, Health: 0, Family: 0 }
    )
  }, [tasks, searchQuery])

  const metrics = useMemo(() => {
    const activeTasks = tasks.filter((t) => !t.completed)
    const completedTasks = tasks.filter((t) => t.completed)
    const weekStartKey = weekDays[0].dateKey
    const weekEndKey = weekDays[weekDays.length - 1].dateKey
    const weekTasks = tasks.filter(
      (t) => t.dueDate && t.dueDate >= weekStartKey && t.dueDate <= weekEndKey
    )
    const weekCompletedTasks = weekTasks.filter((t) => t.completed)
    const upcomingTasks = activeTasks.filter(
      (t) => t.dueDate && t.dueDate > todayKey && t.dueDate <= nextWeekKey
    )
    const dueTomorrowCount = activeTasks.filter(
      (t) => t.dueDate === tomorrowKey
    ).length
    const dueTodayCount = activeTasks.filter(
      (t) =>
        t.requiresImmediateAttention || (t.dueDate && t.dueDate <= todayKey)
    ).length

    const completionRate =
      tasks.length > 0
        ? Math.round((completedTasks.length / tasks.length) * 100)
        : 0
    const weeklyCompletionRate =
      weekTasks.length > 0
        ? Math.round((weekCompletedTasks.length / weekTasks.length) * 100)
        : 0

    const weeklyBars = weekDays.map((day) => {
      const dayTasks = tasks.filter((t) => t.dueDate === day.dateKey)
      const done = dayTasks.filter((t) => t.completed).length
      const pct =
        dayTasks.length > 0 ? Math.round((done / dayTasks.length) * 100) : 0
      const dateObj = parseDateKey(day.dateKey)
      const shortDay = dateObj.toLocaleDateString('en-US', { weekday: 'short' })
      return {
        dateKey: day.dateKey,
        label: shortDay,
        percentage: pct,
        total: dayTasks.length,
        completed: done,
        isCurrent: day.dateKey === selectedDate,
      }
    })

    return {
      totalCount: tasks.length,
      activeCount: activeTasks.length,
      pendingCount: activeTasks.filter((t) => t.status === 'Pending').length,
      inProgressCount: activeTasks.filter((t) => t.status === 'In Progress').length,
      completedCount: completedTasks.length,
      upcomingCount: upcomingTasks.length,
      dueTomorrowCount,
      dueTodayCount,
      completionRate,
      weeklyCompletionRate,
      weeklyCompletedCount: weekCompletedTasks.length,
      weeklyTaskCount: weekTasks.length,
      weeklyBars,
    }
  }, [tasks, tomorrowKey, todayKey, nextWeekKey, weekDays, selectedDate])

  const topAiTask = useMemo(() => selectTopGeminiTask(tasks), [tasks])

  const aiState = useMemo(
    () => ({
      loading: aiRefreshing,
      backendHealthy,
      topTask: topAiTask,
      checkedAt: aiCheckedAt,
    }),
    [aiRefreshing, backendHealthy, topAiTask, aiCheckedAt]
  )

  const value = {
    tasks,
    loadingTasks,
    apiError,
    reloadTasks,
    filteredTasks,
    categoryCounts,
    metrics,
    activeTab,
    setActiveTab,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    todayKey,
    tomorrowKey,
    weekDays,
    selectedDate,
    setSelectedDate,
    selectedEventId,
    setSelectedEventId,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    modalState,
    openCreateModal,
    openEditModal,
    closeModal,
    aiState,
    refreshAiRecommendation,
  }

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>
}
