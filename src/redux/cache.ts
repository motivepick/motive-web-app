import { ITask, IUser, TASK_LIST_ID, TaskList } from '../models/appModel'
import { DEFAULT_LIMIT } from '../config'
import { api } from './api'
import type { AppStore, RootState } from './store'

/**
 * The last seen user and tasks, kept in the local storage, so on reload the app shows them at once and refreshes them in
 * the background (stale-while-revalidate) instead of showing a loading state.
 */
export interface Cache {
    user: IUser
    inbox?: TaskList
    schedule?: ITask[]
}

const KEY = 'milestone.cache.v1'
const SAVE_DELAY_MS = 300

// Set on logout, so a pending save does not bring the cache back before the page goes away
let cleared = false

export const readCache = (): Cache | null => {
    try {
        const value = localStorage.getItem(KEY)
        return value ? JSON.parse(value) : null
    } catch {
        return null
    }
}

export const clearCache = () => {
    cleared = true
    try {
        localStorage.removeItem(KEY)
    } catch {
        // The storage may be unavailable, e.g. in private mode, then there is nothing to clear
    }
}

const toCache = (state: RootState): Cache | null => {
    const user = api.endpoints.fetchUser.select()(state).data
    if (!user) return null
    const inbox = api.endpoints.fetchTaskList.select(TASK_LIST_ID.INBOX)(state).data
    // eslint-disable-next-line no-undefined
    const schedule = api.endpoints.fetchSchedule.select(undefined)(state).data
    return {
        user,
        inbox: inbox ? { totalElements: inbox.totalElements, tasks: inbox.tasks.slice(0, DEFAULT_LIMIT) } : readCache()?.inbox,
        schedule: schedule ?? readCache()?.schedule
    }
}

/**
 * Shows the tasks from the last visit at once. They are marked as loaded, so they must be refreshed right after.
 * The entries are added synchronously, otherwise they would be loading for a moment and a refresh would be skipped.
 */
export const showCachedTasks = (store: AppStore, cache: Cache | null) => store.dispatch(api.util.upsertQueryEntries([
    ...cache?.inbox ? [{ endpointName: 'fetchTaskList' as const, arg: TASK_LIST_ID.INBOX as const, value: cache.inbox }] : [],
    // eslint-disable-next-line no-undefined
    ...cache?.schedule ? [{ endpointName: 'fetchSchedule' as const, arg: undefined, value: cache.schedule }] : []
]))

export const persistCache = (store: AppStore) => {
    let timeout: ReturnType<typeof setTimeout> | null = null
    let saved = ''
    const save = () => {
        if (timeout) clearTimeout(timeout)
        timeout = null
        const cache = cleared ? null : toCache(store.getState())
        if (!cache) return
        const value = JSON.stringify(cache)
        if (value === saved) return
        saved = value
        try {
            localStorage.setItem(KEY, value)
        } catch {
            // Out of quota or unavailable storage only means a slower next start
        }
    }
    store.subscribe(() => {
        if (timeout) clearTimeout(timeout)
        timeout = setTimeout(save, SAVE_DELAY_MS)
    })
    // A reload right after a change must not wait for the delayed save, or the next start shows the tasks as they were
    window.addEventListener('pagehide', () => timeout && save())
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && timeout && save())
}
