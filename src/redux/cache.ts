import { IUser } from '../models/appModel'
import { api } from './api'
import type { AppStore } from './store'

/**
 * The last seen user, kept in the local storage, so on reload the app shows up at once and the request only confirms
 * the session is still alive. The tasks are kept on the device too, see LocalTasks.
 */
export interface Cache {
    user: IUser
}

const KEY = 'milestone.cache.v3'
// They also kept the first tasks of the lists
const OLD_KEYS = ['milestone.cache.v1', 'milestone.cache.v2']

// Set on logout, so a pending save does not bring the cache back before the page goes away
let cleared = false

const removeOldKeys = () => OLD_KEYS.forEach(key => localStorage.removeItem(key))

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
        removeOldKeys()
    } catch {
        // The storage may be unavailable, e.g. in private mode, then there is nothing to clear
    }
}

export const persistCache = (store: AppStore) => {
    let saved = ''
    try {
        removeOldKeys()
    } catch {
        // Unavailable storage, nothing to remove
    }
    store.subscribe(() => {
        const user = api.endpoints.fetchUser.select()(store.getState()).data
        if (cleared || !user) return
        const value = JSON.stringify({ user })
        if (value === saved) return
        saved = value
        try {
            localStorage.setItem(KEY, value)
        } catch {
            // Out of quota or unavailable storage only means a slower next start
        }
    })
}
