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
    const [endInView, setEndInView] = useState(false)
    const onEndReached = useEffectEvent(showMore)

    useEffect(() => {
        if (!end) return
        const observer = new IntersectionObserver(
            ([entry]) => setEndInView(entry.isIntersecting),
            { rootMargin: `0px 0px ${PRELOAD_SCREENS * 100}% 0px` }
        )
        observer.observe(end)
        return () => observer.disconnect()
    }, [end])

    // Before the paint, so the "show more" button does not blink between two parts
    useLayoutEffect(() => {
        // The observer may not have reported yet that the part just shown pushed the end away, so the position is checked
        if (end && endInView && hasMore && isNearViewport(end)) onEndReached()
    }, [end, endInView, hasMore, shown])

    return useCallback((element: Element | null) => setEnd(element), [])
}
