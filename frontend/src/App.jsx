import { TaskProvider } from './context/TaskContext'
import DashboardPage from './pages/DashboardPage'

function App() {
  return (
    <TaskProvider>
      <DashboardPage />
    </TaskProvider>
  )
}

export default App
