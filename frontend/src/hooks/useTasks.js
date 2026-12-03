import { useContext } from 'react'
import { TaskContext } from '../context/taskContextObject'

export function useTasks() {
  const ctx = useContext(TaskContext)
  if (!ctx) {
    throw new Error('useTasks must be used inside a TaskProvider')
  }
  return ctx
}
