import { ITask, IUser, SCHEDULE_TASK_LIST_IDS, TASK_LIST_ID } from '../models/appModel'
import { DEFAULT_LIMIT } from '../config'
import { api } from './api'
import type { AppStore, RootState } from './store'

/**
 * The last seen user and tasks, kept in the local storage, so on reload the app shows them at once and refreshes them in
 * the background (stale-while-revalidate) instead of showing a loading state.
 */
export interface Cache {
    user: IUser
    inbox?: {
        totalElements: number
        tasks: ITask[]
    }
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
    const { taskLists, byId } = state.tasks
    const tasks = (ids: number[]) => ids.map(id => byId[id]).filter(Boolean)
    const inbox = taskLists[TASK_LIST_ID.INBOX]
    const scheduleLoaded = taskLists[TASK_LIST_ID.SCHEDULE_0].status === 'SUCCEEDED'
    return {
        user,
        inbox: ['SUCCEEDED', 'STALE'].includes(inbox.status)
            ? { totalElements: inbox.totalElements, tasks: tasks(inbox.allIds.slice(0, DEFAULT_LIMIT)) }
            : readCache()?.inbox,
        schedule: scheduleLoaded ? tasks(SCHEDULE_TASK_LIST_IDS.flatMap(id => taskLists[id].allIds)) : readCache()?.schedule
    }
}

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
