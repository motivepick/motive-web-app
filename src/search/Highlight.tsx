import React, { createContext, FC, ReactNode, useContext } from 'react'
import { normalize } from './search'

/** The words of the search the texts of the tasks highlight, none outside of the search */
export const HighlightContext = createContext<string[]>([])

/** The parts of the text with the words, as [start, end) ranges in order, the overlapping ones merged */
export const highlightRanges = (text: string, words: string[]): [number, number][] => {
    const normalized = normalize(text)
    const ranges: [number, number][] = []
    for (const word of words) {
        for (let at = normalized.indexOf(word); at >= 0; at = normalized.indexOf(word, at + word.length)) {
            ranges.push([at, at + word.length])
        }
    }
    ranges.sort((a, b) => a[0] - b[0])
    const merged: [number, number][] = []
    for (const range of ranges) {
        const last = merged.at(-1)
        if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
        else merged.push([...range])
    }
    return merged
}

export const highlight = (text: string, words: string[]): ReactNode => {
    const ranges = highlightRanges(text, words)
    if (ranges.length === 0) return text
    const parts: ReactNode[] = []
    let from = 0
    for (const [start, end] of ranges) {
        if (start > from) parts.push(text.slice(from, start))
        parts.push(<mark key={start} className="search-match">{text.slice(start, end)}</mark>)
        from = end
    }
    if (from < text.length) parts.push(text.slice(from))
    return parts
}

/** The text with the words of the search highlighted */
export const Highlighted: FC<{ children: string }> = ({ children }) => {
    const words = useContext(HighlightContext)
    return <>{highlight(children, words)}</>
}
