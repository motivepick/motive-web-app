import * as React from 'react'
import { act, render } from '@testing-library/react'
import { DayStrip } from '../DayStrip'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (str: string) => str, i18n: { language: 'en' } })
}))

const firstDay = (container: HTMLElement) => container.querySelector('[data-day]')?.getAttribute('data-day')

describe('DayStrip', () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }))
    afterEach(() => vi.useRealTimers())

    it('starts from the new day once the midnight has passed', () => {
        vi.setSystemTime(new Date(2027, 0, 1, 23, 59))
        const { container, rerender } = render(<DayStrip visible={false} activeDay={null} scrollDown="no"/>)
        expect(firstDay(container)).toBe('2027-01-01')

        act(() => vi.advanceTimersByTime(2 * 60 * 1000))
        rerender(<DayStrip visible activeDay={null} scrollDown="no"/>)

        expect(firstDay(container)).toBe('2027-01-02')
    })
})
