import { TASK_LIST_ID, TaskListType } from '../models/appModel'
import { LocalTask } from '../sync/changes'
import { taskList } from '../sync/tasks'

/** The lists in the order the results show them: the tasks to do first, the closed ones last */
export const SEARCHED_LISTS: TaskListType[] = [TASK_LIST_ID.INBOX, TASK_LIST_ID.LATER, TASK_LIST_ID.CLOSED]

export type SearchResults = { list: TaskListType, tasks: LocalTask[] }[]

/**
 * The text as it is compared: in lower case, with "ё" as "е". Each character stays one character, so a match found in the
 * normalized text is at the same place in the original one, e.g. to highlight it.
 */
export const normalize = (text: string): string => {
    const lower = text.toLowerCase()
    // A few letters, e.g. "İ", become longer in lower case, those are kept as they are
    const sameLength = lower.length === text.length ? lower : Array.from(text, char => {
        const it = char.toLowerCase()
        return it.length === char.length ? it : char
    }).join('')
    return sameLength.replaceAll('ё', 'е')
}

/** The words of the query, each must be found in the name or in the description, in any order */
export const searchWords = (query: string): string[] => [...new Set(normalize(query).split(/\s+/).filter(Boolean))]

const matches = (task: LocalTask, words: string[]): boolean => {
    const text = normalize(`${task.name}\n${task.description}`)
    return words.every(word => text.includes(word))
}

/** The tasks with all the words, by list, each list in its order. Empty for an empty query. */
export const search = (tasks: LocalTask[], query: string): SearchResults => {
    const words = searchWords(query)
    if (words.length === 0) return []
    const found = tasks.filter(task => matches(task, words))
    return SEARCHED_LISTS
        .map(list => ({ list, tasks: taskList(found, list) }))
        .filter(it => it.tasks.length > 0)
}

const SNIPPET_BEFORE = 20

/**
 * The part of the description to show in one line when the name does not have all the words: from shortly before the
 * first word found, so it is seen. Null if the name has all of them, or the description has none.
 */
export const descriptionSnippet = (name: string, description: string, words: string[]): string | null => {
    const normalizedName = normalize(name)
    if (words.every(word => normalizedName.includes(word))) return null
    const line = description.replace(/\s+/g, ' ').trim()
    const normalized = normalize(line)
    const found = words.map(word => normalized.indexOf(word)).filter(it => it >= 0)
    if (found.length === 0) return null
    const at = Math.min(...found)
    if (at <= SNIPPET_BEFORE) return line
    // From the start of a word, so the snippet does not begin with a part of one
    const start = line.lastIndexOf(' ', at - SNIPPET_BEFORE) + 1
    return `…${line.slice(start)}`
}
