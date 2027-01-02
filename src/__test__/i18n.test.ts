import { formatDueDate, t } from '../i18n'
import { DateTime, Settings } from 'luxon'

const formatDateShort = (date: string, lng: string) => formatDueDate(date, lng)

Settings.defaultZone = 'UTC+3'
Settings.now = () => DateTime.fromJSDate(new Date('2024-08-25T00:59:59.999999999+03:00')).valueOf()

describe('i18n', () => {
    const yesterdayTodayOrTomorrow: ReadonlyArray<readonly [string, string]> = [
        ['today', DateTime.local().plus({ days: 0 }).toISODate()],
        ['tomorrow', DateTime.local().plus({ days: 1 }).toISODate()],
        ['yesterday', DateTime.local().plus({ days: -1 }).toISODate()]
    ]

    it.each(yesterdayTodayOrTomorrow)('should use relative time to translate near dates: "%s"', (expectedTranslatedDate, date) => {
        const formattedDate = formatDateShort(date, 'en')
        expect(formattedDate).toEqual(expectedTranslatedDate)
    })

    it('should use WEEKDAY time to translate near dates', () => {
        const date = DateTime.local().plus({ days: 2 }).toISODate()
        const formattedDate = formatDateShort(date, 'en')
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
        expect(weekdays).toContainEqual(formattedDate.toLowerCase())
    })

    it('should use DATE_SHORT time to translate far dates', () => {
        const formattedDate = formatDateShort('2022-01-01', 'en')
        expect(formattedDate).toEqual('01.01.2022')
    })

    it('should format end of yesterday as "yesterday"', () => {
        const formattedDate = formatDateShort('2024-08-24T23:59:59.999999999+03:00', 'en')
        expect(formattedDate).toEqual('yesterday')
    })

    it('should format end of today as "today"', () => {
        const formattedDate = formatDateShort('2024-08-25T23:59:59.999999999+03:00', 'en')
        expect(formattedDate).toEqual('today')
    })

    it('should format end of tomorrow as "tomorrow"', () => {
        const formattedDate = formatDateShort('2024-08-26T23:59:59.999999999+03:00', 'en')
        expect(formattedDate).toEqual('tomorrow')
    })
})

describe('t', () => {
    it('puts the values in the text and picks the plural form by the count', () => {
        expect(t('scheduledFor', { date: 'today' })).toEqual('Scheduled for today')
        expect(t('numberOfTasks', { count: 1 })).toEqual('1 task')
        expect(t('numberOfTasks', { count: 5 })).toEqual('5 tasks')
    })

    it('gives the key if there is no text for it', () => {
        expect(t('no.such.key')).toEqual('no.such.key')
    })

    it('takes the first language of the browser the app has, with the Russian plural forms', async () => {
        vi.stubGlobal('navigator', { languages: ['de-DE', 'ru-RU', 'en-US'] })
        vi.resetModules()
        const ru = await import('../i18n')
        vi.unstubAllGlobals()
        expect(ru.language).toEqual('ru')
        expect(document.documentElement.lang).toEqual('ru')
        expect([1, 3, 5, 21].map(count => ru.t('numberOfTasks', { count }))).toEqual(['1 задача', '3 задачи', '5 задач', '21 задача'])
        expect(ru.t('taskCompleted')).not.toEqual(t('taskCompleted'))
    })
})
