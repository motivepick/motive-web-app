import { generateKeyBetween } from 'fractional-indexing'

/**
 * Keys that order the tasks: a key between two others is always there, so a move changes one task. The back end and the
 * iOS app use the same algorithm as fractional-indexing 3.2.0 (4.0.0 gives the same keys). The keys compare as plain strings, code unit by code unit,
 * like in the back end's database.
 */
export const compareKeys = (a: string | null, b: string | null): number => {
    if (a === b) return 0
    if (a === null) return -1
    if (b === null) return 1
    return a < b ? -1 : 1
}

export const isValidKey = (key: string): boolean => {
    try {
        generateKeyBetween(key, null)
        return true
    } catch {
        return false
    }
}

const between = (a: string | null, b: string | null): string | null => {
    try {
        return generateKeyBetween(a, b)
    } catch {
        return null
    }
}

/**
 * A key that puts a task at the index of the other tasks, in order. If the neighbours have equal keys, e.g. given on two
 * devices at once, there is no key between them, so the next greater key is taken instead. Null if there is no key.
 */
export const keyAt = (keys: (string | null)[], index: number): string | null => {
    const at = Math.min(Math.max(index, 0), keys.length)
    const before = at > 0 ? keys[at - 1] : null
    const previous = before !== null && isValidKey(before) ? before : null
    const next = keys.slice(at).find(key => key !== null && isValidKey(key) && (previous === null || previous < key)) ?? null
    return between(previous, next)
}

// Before all the other keys, like the back end puts a task on top
export const keyOnTop = (keys: (string | null)[]): string => {
    const first = keys.filter((key): key is string => key !== null && isValidKey(key)).sort(compareKeys)[0] ?? null
    return between(null, first) ?? 'a0'
}
