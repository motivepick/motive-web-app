import React, { createContext, FC, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { DateTime } from 'luxon'
import { useTranslation } from 'react-i18next'
import { DraggableStateSnapshot, DraggingStyle, NotDraggingStyle } from '@hello-pangea/dnd'
import { useToday } from '../../utils/useToday'

import './DayStrip.css'

const NUMBER_OF_DAYS = 7

// Extra room around the strip where auto-scroll stops, so the page does not move while the user aims at a day
const STRIP_MARGIN_PX = 32

interface DayStripHover {
    day: string | null
    nearStrip: boolean
}

const NO_HOVER: DayStripHover = { day: null, nearStrip: false }

const nextDays = (today: string): DateTime[] => {
    const start = DateTime.fromISO(today)
    return Array.from({ length: NUMBER_OF_DAYS }, (_, i) => start.plus({ days: i }))
}

const findHover = (x: number, y: number): DayStripHover => {
    const strip = document.querySelector<HTMLElement>('.day-strip')
    if (!strip) return NO_HOVER
    const rect = strip.getBoundingClientRect()
    const nearStrip = y >= rect.top - STRIP_MARGIN_PX
    if (y < rect.top || x < rect.left || x > rect.right) return { day: null, nearStrip }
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
    return { day, nearStrip }
}

/**
 * The days are not droppables: the library disables window auto-scroll when any droppable is fixed on the page,
 * so the strip tracks the pointer itself and the drop is resolved in onDragEnd.
 */
export const useDayStripHover = (dragging: boolean): DayStripHover => {
    const [hover, setHover] = useState<DayStripHover>(NO_HOVER)

    useEffect(() => {
        if (!dragging) return
        const update = (x: number, y: number) => {
            const next = findHover(x, y)
            setHover(current => current.day === next.day && current.nearStrip === next.nearStrip ? current : next)
        }
        const onMouseMove = (e: MouseEvent) => update(e.clientX, e.clientY)
        const onTouchMove = (e: TouchEvent) => e.touches.length > 0 && update(e.touches[0].clientX, e.touches[0].clientY)
        window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true })
        window.addEventListener('touchmove', onTouchMove, { capture: true, passive: true })
        return () => {
            window.removeEventListener('mousemove', onMouseMove, { capture: true })
            window.removeEventListener('touchmove', onTouchMove, { capture: true })
            setHover(NO_HOVER)
        }
    }, [dragging])

    return dragging ? hover : NO_HOVER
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
}

export const DayStrip: FC<Props> = ({ visible, activeDay }) => {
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
                <div className="day-strip-hint">{t('dayStrip.hint')}</div>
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
