import React, { createContext, FC, PropsWithChildren, useCallback, useContext, useMemo, useSyncExternalStore } from 'react'
import { TaskListType } from '../models/appModel'
import { LocalTask } from './changes'
import { schedule, taskList, Tasks } from './tasks'
import { search, SearchResults } from '../search/search'

const TasksContext = createContext<Tasks | null>(null)

const SyncContext = createContext<() => void>(() => undefined)

export const TasksProvider: FC<PropsWithChildren<{ tasks: Tasks, sync?: () => void }>> = ({ tasks, sync = () => undefined, children }) =>
    <TasksContext.Provider value={tasks}>
        <SyncContext.Provider value={sync}>{children}</SyncContext.Provider>
    </TasksContext.Provider>

// Sends the changes and takes the ones made elsewhere now
export const useSync = (): () => void => useContext(SyncContext)

export const useTasks = (): Tasks => {
    const tasks = useContext(TasksContext)
    if (!tasks) throw new Error('useTasks must be used within TasksProvider')
    return tasks
}

// All the tasks on the device, a new array after every change
const useAllTasks = (): LocalTask[] => {
    const { local } = useTasks()
    const subscribe = useCallback((listener: () => void) => local.subscribe(listener), [local])
    return useSyncExternalStore(subscribe, () => local.all())
}

// Whether the tasks were pulled at least once, before that the device knows nothing
export const useTasksPulled = (): boolean => {
    const { local } = useTasks()
    const subscribe = useCallback((listener: () => void) => local.subscribe(listener), [local])
    return useSyncExternalStore(subscribe, () => local.pulled)
}

export const useTaskList = (list: TaskListType): LocalTask[] => {
    const all = useAllTasks()
    return useMemo(() => taskList(all, list), [all, list])
}

export const useSchedule = (): LocalTask[] => {
    const all = useAllTasks()
    return useMemo(() => schedule(all), [all])
}

export const useSearch = (query: string): SearchResults => {
    const all = useAllTasks()
    return useMemo(() => search(all, query), [all, query])
}
