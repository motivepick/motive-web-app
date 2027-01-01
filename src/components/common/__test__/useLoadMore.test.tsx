import * as React from 'react'
import { act, render } from '@testing-library/react'
import { useLoadMore } from '../useLoadMore'

type Props = { hasMore?: boolean, loading?: boolean, failed?: boolean, loadMore: () => void }

const List = ({ hasMore = true, loading = false, failed = false, loadMore }: Props) => {
    const end = useLoadMore({ hasMore, loading, failed, loadMore })
    return <div ref={end} data-testid="end"/>
}

let reportEndInView: (inView: boolean) => void
let endTop: number

beforeEach(() => {
    endTop = 0
    vi.stubGlobal('IntersectionObserver', class {
        constructor(callback: IntersectionObserverCallback) {
            reportEndInView = isIntersecting => act(() => callback([{ isIntersecting } as IntersectionObserverEntry], this as never))
        }
        observe() {}
        disconnect() {}
    })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: endTop }) as DOMRect)
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test('loads the next page when the end of the list comes into view', () => {
    const loadMore = vi.fn()
    render(<List loadMore={loadMore}/>)
    expect(loadMore).not.toHaveBeenCalled()

    reportEndInView(true)

    expect(loadMore).toHaveBeenCalledTimes(1)
})

test('loads the next page right after the previous one if the end of the list is still in view', () => {
    const loadMore = vi.fn()
    const { rerender } = render(<List loadMore={loadMore}/>)
    reportEndInView(true)
    rerender(<List loading loadMore={loadMore}/>)

    // The user stays at the very end, so the observer reports nothing new when the page arrives
    rerender(<List loadMore={loadMore}/>)

    expect(loadMore).toHaveBeenCalledTimes(2)
})

test('does not load the next page if the loaded one pushed the end of the list away', () => {
    const loadMore = vi.fn()
    const { rerender } = render(<List loadMore={loadMore}/>)
    reportEndInView(true)
    rerender(<List loading loadMore={loadMore}/>)

    endTop = 10 * window.innerHeight
    rerender(<List loadMore={loadMore}/>)

    expect(loadMore).toHaveBeenCalledTimes(1)
})

test('does not retry by itself after a failure, nor load past the end', () => {
    const loadMore = vi.fn()
    const { rerender } = render(<List failed loadMore={loadMore}/>)
    reportEndInView(true)
    rerender(<List hasMore={false} loadMore={loadMore}/>)

    expect(loadMore).not.toHaveBeenCalled()
})
