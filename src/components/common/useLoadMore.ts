import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

// The next page starts loading about a screen before the end of the list, so usually it is there before it is needed
const PRELOAD_SCREENS = 1

const isNearViewport = (element: Element) => element.getBoundingClientRect().top < window.innerHeight * (1 + PRELOAD_SCREENS)

/**
 * Loads the next page of a list when its end comes near the viewport. Returns a ref for an element placed right after
 * the list.
 *
 * Unlike an observer that reacts only when the end of the list enters the viewport, it checks again after every load:
 * when the user has scrolled to the very end while a page was loading, the end stays in view and the next page loads.
 * It does not retry by itself after a failure, otherwise it would retry forever while the back end is down.
 */
export const useLoadMore = ({ hasMore, loading, failed, loadMore }: {
    hasMore: boolean,
    loading: boolean,
    failed: boolean,
    loadMore: () => void
}) => {
    const [end, setEnd] = useState<Element | null>(null)
    const [endInView, setEndInView] = useState(false)
    const loadMoreRef = useRef(loadMore)
    loadMoreRef.current = loadMore

    useEffect(() => {
        if (!end) return
        const observer = new IntersectionObserver(
            ([entry]) => setEndInView(entry.isIntersecting),
            { rootMargin: `0px 0px ${PRELOAD_SCREENS * 100}% 0px` }
        )
        observer.observe(end)
        return () => observer.disconnect()
    }, [end])

    // Before the paint, so the "show more" button does not blink between two pages
    useLayoutEffect(() => {
        // The observer may not have reported yet that a freshly loaded page pushed the end away, so the position is checked
        if (end && endInView && hasMore && !loading && !failed && isNearViewport(end)) loadMoreRef.current()
    }, [end, endInView, hasMore, loading, failed])

    return useCallback((element: Element | null) => setEnd(element), [])
}
