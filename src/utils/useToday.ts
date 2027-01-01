import { DateTime } from 'luxon'
import { useEffect, useState } from 'react'

const today = () => DateTime.local().toISODate()!

/**
 * Today as an ISO date. It changes at midnight, and also when the page comes back after the computer slept through it.
 */
export const useToday = (): string => {
    const [value, setValue] = useState(today)
    useEffect(() => {
        const update = () => setValue(today())
        const timeout = setTimeout(update, DateTime.local().endOf('day').diffNow().toMillis() + 1)
        document.addEventListener('visibilitychange', update)
        return () => {
            clearTimeout(timeout)
            document.removeEventListener('visibilitychange', update)
        }
    }, [value])
    return value
}
