import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useState } from 'react'

// The next part is shown about a screen before the end of the list, so usually it is there before it is needed
const PRELOAD_SCREENS = 1

const isNearViewport = (element: Element) => element.getBoundingClientRect().top < window.innerHeight * (1 + PRELOAD_SCREENS)

/**
 * Shows the next part of a long list when its end comes near the viewport. Returns a ref for an element placed right
 * after the list.
 *
 * Unlike an observer that reacts only when the end of the list enters the viewport, it checks again after every part:
 * when the user has scrolled to the very end, the end stays in view and the next part is shown.
 */
export const useLoadMore = ({ hasMore, shown, showMore }: {
    hasMore: boolean,
    // How many items are shown
    shown: number,
    showMore: () => void
}) => {
    const [end, setEnd] = useState<Element | null>(null)
    const onEndNear = useEffectEvent(() => {
        if (hasMore) showMore()
    })

    // Observed anew after every part: an observer reports only a change, and the end may leave the view and come back
    // before it looks, e.g. as the user keeps scrolling, while a new observation reports where the end is at once
    useEffect(() => {
        if (!end) return
        const observer = new IntersectionObserver(
            ([entry]) => entry.isIntersecting && onEndNear(),
            { rootMargin: `0px 0px ${PRELOAD_SCREENS * 100}% 0px` }
        )
        observer.observe(end)
        return () => observer.disconnect()
    }, [end, shown])

    // Before the paint, so the "show more" button does not blink between two parts
    useLayoutEffect(() => {
        if (end && isNearViewport(end)) onEndNear()
    }, [end, shown])

    return useCallback((element: Element | null) => setEnd(element), [])
}
