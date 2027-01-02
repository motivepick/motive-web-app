import * as React from 'react'
import { act, render } from '@testing-library/react'
import { useLoadMore } from '../useLoadMore'

type Props = { hasMore?: boolean, shown?: number, showMore: () => void }

const List = ({ hasMore = true, shown = 40, showMore }: Props) => {
    const end = useLoadMore({ hasMore, shown, showMore })
    return <div ref={end} data-testid="end"/>
}

const FAR = 10 * window.innerHeight

let reportEndInView: (inView: boolean) => void
let endTop: number

beforeEach(() => {
    endTop = FAR
    vi.stubGlobal('IntersectionObserver', class {
        constructor(callback: IntersectionObserverCallback) {
            reportEndInView = isIntersecting => {
                endTop = isIntersecting ? 0 : FAR
                act(() => callback([{ isIntersecting } as IntersectionObserverEntry], this as never))
            }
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

test('shows more when the end of the list comes into view', () => {
    const showMore = vi.fn()
    render(<List showMore={showMore}/>)
    expect(showMore).not.toHaveBeenCalled()

    reportEndInView(true)

    expect(showMore).toHaveBeenCalledTimes(1)
})

test('shows more right after the previous part if the end of the list is still in view', () => {
    const showMore = vi.fn()
    const { rerender } = render(<List showMore={showMore}/>)
    reportEndInView(true)

    // The user stays at the very end, so the observer reports nothing new when the part is shown
    rerender(<List shown={80} showMore={showMore}/>)

    expect(showMore).toHaveBeenCalledTimes(2)
})

test('does not show more if the part shown pushed the end of the list away', () => {
    const showMore = vi.fn()
    const { rerender } = render(<List showMore={showMore}/>)
    reportEndInView(true)

    endTop = FAR
    rerender(<List shown={80} showMore={showMore}/>)

    expect(showMore).toHaveBeenCalledTimes(1)
})

test('shows more when the end comes back before the observer saw it leave', () => {
    const showMore = vi.fn()
    const { rerender } = render(<List showMore={showMore}/>)
    reportEndInView(true)
    endTop = FAR
    rerender(<List shown={80} showMore={showMore}/>)

    // A new observation after the part, as a browser reports where the element is when it starts to observe it
    reportEndInView(true)

    expect(showMore).toHaveBeenCalledTimes(2)
})

test('does not show past the end', () => {
    const showMore = vi.fn()
    render(<List hasMore={false} showMore={showMore}/>)
    reportEndInView(true)

    expect(showMore).not.toHaveBeenCalled()
})
