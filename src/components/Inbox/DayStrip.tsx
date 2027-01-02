import React, { createContext, CSSProperties, FC, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { DateTime } from 'luxon'
import { useTranslation } from 'react-i18next'
import { DraggableStateSnapshot, DraggingStyle, NotDraggingStyle } from '@hello-pangea/dnd'
import { faArrowDown } from '@fortawesome/free-solid-svg-icons/faArrowDown'
import { useToday } from '../../utils/useToday'
import Icon from '../Icon'

import './DayStrip.css'

const NUMBER_OF_DAYS = 7

// Extra room around the strip where auto-scroll stops, so the page does not move while the user aims at a day
const STRIP_MARGIN_PX = 32

// The part of the window at the bottom where the library scrolls the page down, its default
const SCROLL_DOWN_ZONE = .25

// The library scrolls on the same move that enters its zone, before the new options apply, so the zone is caught earlier
const SCROLL_DOWN_ZONE_LEAD_PX = 32

// Above the strip the page scrolls down only after the pointer stays there this long, not on the way to a day
export const SCROLL_DOWN_DELAY_MS = 500

type Zone = 'strip' | 'scrollDown' | 'elsewhere'

interface Pointer {
    day: string | null
    zone: Zone
}

/** Whether the page waits for the pointer held above the strip to scroll down, or already scrolls */
export type ScrollDown = 'no' | 'waiting' | 'scrolling'

interface DayStripHover {
    day: string | null
    autoScroll: boolean
    scrollDown: ScrollDown
}

const NOWHERE: Pointer = { day: null, zone: 'elsewhere' }

const NO_HOVER: DayStripHover = { day: null, autoScroll: true, scrollDown: 'no' }

const nextDays = (today: string): DateTime[] => {
    const start = DateTime.fromISO(today)
    return Array.from({ length: NUMBER_OF_DAYS }, (_, i) => start.plus({ days: i }))
}

const findPointer = (x: number, y: number): Pointer => {
    const strip = document.querySelector<HTMLElement>('.day-strip')
    if (!strip) return NOWHERE
    const rect = strip.getBoundingClientRect()
    const zone: Zone = y >= rect.top - STRIP_MARGIN_PX ? 'strip' : y >= window.innerHeight * (1 - SCROLL_DOWN_ZONE) - SCROLL_DOWN_ZONE_LEAD_PX ? 'scrollDown' : 'elsewhere'
    if (y < rect.top || x < rect.left || x > rect.right) return { day: null, zone }
    // Inside the strip the closest day wins, so the gaps between days are not dead zones
    let day: string | null = null
    let distance = Infinity
    strip.querySelectorAll<HTMLElement>('[data-day]').forEach(element => {
        const box = element.getBoundingClientRect()
        const d = Math.abs(box.left + box.width / 2 - x)
        if (d < distance) {
            distance = d
            day = element.dataset.day ?? null
        }
    })
    return { day, zone }
}

/**
 * The days are not droppables: the library disables window auto-scroll when any droppable is fixed on the page,
 * so the strip tracks the pointer itself and the drop is resolved in onDragEnd.
 */
export const useDayStripHover = (dragging: boolean): DayStripHover => {
    const [pointer, setPointer] = useState<Pointer>(NOWHERE)
    const [held, setHeld] = useState(false)

    useEffect(() => {
        if (!dragging) return
        let timer = 0
        let zone: Zone = 'elsewhere'
        const update = (x: number, y: number) => {
            const next = findPointer(x, y)
            if (next.zone !== zone) {
                zone = next.zone
                window.clearTimeout(timer)
                setHeld(false)
                if (zone === 'scrollDown') timer = window.setTimeout(() => setHeld(true), SCROLL_DOWN_DELAY_MS)
            }
            setPointer(current => current.day === next.day && current.zone === next.zone ? current : next)
        }
        const onMouseMove = (e: MouseEvent) => update(e.clientX, e.clientY)
        const onTouchMove = (e: TouchEvent) => e.touches.length > 0 && update(e.touches[0].clientX, e.touches[0].clientY)
        window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true })
        window.addEventListener('touchmove', onTouchMove, { capture: true, passive: true })
        return () => {
            window.clearTimeout(timer)
            window.removeEventListener('mousemove', onMouseMove, { capture: true })
            window.removeEventListener('touchmove', onTouchMove, { capture: true })
            setPointer(NOWHERE)
            setHeld(false)
        }
    }, [dragging])

    const scrollingDown = dragging && pointer.zone === 'scrollDown' && held
    const scrollDown: ScrollDown = pointer.zone !== 'scrollDown' ? 'no' : held ? 'scrolling' : 'waiting'

    // The library scrolls on a move, and a held pointer does not move: a nudge starts the scroll that goes on by itself
    useEffect(() => {
        if (scrollingDown) window.scrollBy(0, 1)
    }, [scrollingDown])

    return dragging ? { day: pointer.day, autoScroll: pointer.zone === 'elsewhere' || scrollingDown, scrollDown } : NO_HOVER
}

const OverDayContext = createContext(false)

export const OverDayProvider = OverDayContext.Provider

/** Shrinks the dragged task over a day and drops it in place, since it stays in the list with a new date. */
export const useDayDropStyle = (style: DraggingStyle | NotDraggingStyle | undefined, snapshot: DraggableStateSnapshot) => {
    const overDay = useContext(OverDayContext)
    if (!overDay || !snapshot.isDragging || !style) return style
    return {
        ...style,
        transform: `${style.transform ?? ''} scale(.5)`,
        opacity: .6,
        // The library waits for transitionend to finish the drop, so the transition must stay, just very short
        ...(snapshot.isDropAnimating ? { transitionDuration: '0.001s' } : {})
    }
}

interface Props {
    visible: boolean
    activeDay: string | null
    scrollDown: ScrollDown
}

export const DayStrip: FC<Props> = ({ visible, activeDay, scrollDown }) => {
    const { t, i18n } = useTranslation()
    const today = useToday()
    const days = useMemo(() => nextDays(today), [today])

    const strip = useRef<HTMLDivElement>(null)

    // Lets other bottom overlays (the undo toast) move up instead of being covered by the strip
    useEffect(() => {
        const root = document.documentElement.style
        if (visible && strip.current) root.setProperty('--ms-day-strip-height', `${strip.current.offsetHeight}px`)
        else root.removeProperty('--ms-day-strip-height')
        return () => {
            root.removeProperty('--ms-day-strip-height')
        }
    }, [visible])

    return (
        <div className={`day-strip-container${visible ? ' visible' : ''}`} aria-hidden={!visible}>
            <div className="day-strip" ref={strip}>
                {/* The dragged task covers the space above the strip, so the strip itself tells to hold the task to scroll down */}
                {scrollDown === 'no'
                    ? <div className="day-strip-hint">{t('dayStrip.hint')}</div>
                    : <div
                        className={`day-strip-hint day-strip-scroll ${scrollDown}`}
                        style={{ '--ms-scroll-down-delay': `${SCROLL_DOWN_DELAY_MS}ms` } as CSSProperties}
                        data-testid="day-strip-scroll"
                    >
                        <Icon icon={faArrowDown}/> {t(scrollDown === 'waiting' ? 'dayStrip.holdToScroll' : 'dayStrip.scrolling')}
                    </div>}
                <div className="day-strip-days">
                    {days.map((day, i) => {
                        const iso = day.toISODate() as string
                        return (
                            <div
                                key={iso}
                                data-day={iso}
                                className={`day-strip-day${iso === activeDay ? ' active' : ''}${i === 0 ? ' today' : ''}`}
                            >
                                <span className="day-strip-weekday">{day.setLocale(i18n.resolvedLanguage ?? 'en').toFormat('ccc')}</span>
                                <span className="day-strip-number">{day.day}</span>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
