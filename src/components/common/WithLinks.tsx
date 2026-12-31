import React, { FC, PropsWithChildren } from 'react'
import Linkify from 'react-linkify'

const MAX_LENGTH = 40

const decode = (value: string) => {
    try {
        return decodeURIComponent(value)
    } catch {
        return value
    }
}

/**
 * Turns a long URL into a short readable label, e.g. "teams.microsoft.com/l/message/…". Only whole path segments are kept,
 * so the label never ends in the middle of a word. The full URL stays in the href and in the tooltip.
 */
export const shortenUrl = (href: string, text: string): string => {
    let url: URL
    try {
        url = new URL(href)
    } catch {
        return text
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return text

    const host = url.hostname.replace(/^www\./, '')
    const segments = url.pathname.split('/').filter(Boolean).map(decode)
    const rest = decode(url.search + url.hash)
    const full = [host, ...segments].join('/') + rest
    if (full.length <= MAX_LENGTH) return full

    let label = host
    for (const segment of segments) {
        if (label.length + 1 + segment.length > MAX_LENGTH - 2) break
        label += `/${segment}`
    }
    if (label === host && segments.length > 0) {
        const room = MAX_LENGTH - host.length - 2
        if (room > 0) return `${label}/${segments[0].slice(0, room)}…`
    }
    return `${label}/…`
}

/**
 * Due to a bug in the library, properties do not propagate to links. Using custom decorator to propagate the target property
 * to make the links open in a new tab.
 */
const componentDecorator = (href: string, text: string, key: number) => (
    <a href={href} key={key} target="_blank" rel="noopener noreferrer" title={href}>
        {shortenUrl(href, text)}
    </a>
)

const WithLinks: FC<PropsWithChildren> = ({ children }) => <Linkify componentDecorator={componentDecorator}>{children}</Linkify>

export default WithLinks
