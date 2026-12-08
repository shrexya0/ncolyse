import { useMemo } from 'react'
import AiRecommendationCard from '../components/AiRecommendationCard'
import TaskRow from '../components/TaskRow'
import { useTasks } from '../hooks/useTasks'
import { SparklesIcon } from '../components/Icons'

export default function AiAssistantPage() {
  const { tasks, aiState, refreshAiRecommendation, openCreateModal } = useTasks()
  const activeTasks = useMemo(() => tasks
    .filter((task) => !task.completed)
    .sort((a, b) => {
      if (a.aiOrder != null && b.aiOrder != null) return a.aiOrder - b.aiOrder
      if (a.aiOrder != null) return -1
      if (b.aiOrder != null) return 1
      return a.id - b.id
    }), [tasks])

  return (
    <section className="route-page">
      <div className="route-heading">
        <div>
          <p className="eyebrow">GEMINI TASK MANAGER</p>
          <h2>AI Assistant</h2>
          <p className="muted-copy">Priorities and schedule suggestions based on your actual tasks.</p>
        </div>
        <button type="button" className="button button-secondary" onClick={refreshAiRecommendation} disabled={aiState.loading}>
          <SparklesIcon />
          <span>{aiState.loading ? 'Re-evaluating…' : 'Re-evaluate priorities'}</span>
        </button>
      </div>

      <div className="assistant-layout">
        <div className="assistant-main">
          <div className="assistant-intro">
            <span className="assistant-glow"><SparklesIcon /></span>
            <div>
              <p className="eyebrow">YOUR NEXT BEST STEP</p>
              <h3>Turn priorities into progress.</h3>
              <p className="muted-copy">Gemini compares your active tasks and suggests what to focus on first. Add clear context to get a more useful schedule.</p>
            </div>
          </div>
          <AiRecommendationCard />
        </div>
        <section className="panel assistant-queue">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">AI EXECUTION ORDER</p>
              <h3>Active task queue</h3>
            </div>
            <span className="queue-count">{activeTasks.length}</span>
          </div>
          {activeTasks.length ? (
            <div className="assistant-task-list">
              {activeTasks.map((task) => <TaskRow key={task.id} task={task} variant="dark" />)}
            </div>
          ) : (
            <div className="empty-state">
              <p>No active tasks to prioritize.</p>
              <button type="button" className="text-link" onClick={openCreateModal}>Create your first task</button>
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
