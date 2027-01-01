/**
 * The text the user typed that the back end has not confirmed yet. It stays in the local storage until then, so neither
 * a failed save nor a reload (e.g. to log in again) loses it.
 */
const KEY = 'milestone.unsaved.v1'

type Texts = Record<string, string>

const SENDING = '#'

const OLD_TASK_KEY = /^task\.\d+\./

// A new task that was being sent when the page went away comes back to its input, in front of what was typed there
const load = (): Texts => {
    let stored: Texts
    try {
        stored = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    } catch {
        return {}
    }
    const drafts: Texts = {}
    const sending: Texts = {}
    // The tasks had numeric IDs before they were kept on the device, a text of one cannot be saved any more
    for (const key of Object.keys(stored).filter(it => !OLD_TASK_KEY.test(it)).sort()) {
        const [input, id] = key.split(SENDING)
        if (id === undefined) drafts[input] = stored[key]
        else sending[input] = sending[input] ? `${sending[input]} ${stored[key]}` : stored[key]
    }
    const result: Texts = { ...drafts }
    for (const [input, text] of Object.entries(sending)) result[input] = drafts[input] ? `${text} ${drafts[input]}` : text
    return result
}

export const sendingKey = (key: string) => `${key}${SENDING}${Date.now()}.${Math.random().toString(36).slice(2)}`

// Read on every render of a task, so kept in memory and only written through to the storage
let texts = load()

// Being sent right now, so not sent again and not shown instead of what the back end is expected to have
const sending = new Map<string, string>()

const listeners = new Set<() => void>()

export const subscribeToUnsavedTexts = (listener: () => void) => {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

const notify = () => listeners.forEach(it => it())

const store = (next: Texts) => {
    texts = next
    notify()
    try {
        if (Object.keys(texts).length > 0) localStorage.setItem(KEY, JSON.stringify(texts))
        else localStorage.removeItem(KEY)
    } catch {
        // Unavailable storage only means the text does not survive a reload
    }
}

export const newTaskKey = (list: string) => `newTask.${list}`

export const taskKey = (id: string, field: 'name' | 'description') => `task.${id}.${field}`

export const unsavedText = (key: string): string | undefined => texts[key]

export const keepUnsavedText = (key: string, text: string) => {
    if (texts[key] !== text) store({ ...texts, [key]: text })
}

/** Without the text, forgets any. With it, only that text, so a newer one typed meanwhile is kept. */
export const forgetUnsavedText = (key: string, text?: string) => {
    if (!(key in texts) || text !== undefined && texts[key] !== text) return
    const { [key]: _, ...rest } = texts
    store(rest)
}

/** The text that did not reach the back end, not the one still on its way */
export const failedText = (key: string): string | undefined => sending.get(key) === texts[key] ? undefined : texts[key]

/** Keeps the text until the back end confirms it. The same text is not sent twice at once. */
export const sendText = async (key: string, text: string, send: () => Promise<boolean>): Promise<boolean> => {
    if (sending.get(key) === text) return true
    keepUnsavedText(key, text)
    sending.set(key, text)
    const saved = await send()
    if (sending.get(key) === text) sending.delete(key)
    if (saved) forgetUnsavedText(key, text)
    else notify()
    return saved
}

export const clearUnsavedTexts = () => store({})

// For tests, which change the storage behind the module's back
export const reloadUnsavedTexts = () => {
    texts = load()
}
