import { DateTime } from 'luxon'
import en from './locales/en/translation.json'
import ru from './locales/ru/translation.json'

type Translation = Record<string, string>

const TRANSLATIONS: Record<string, Translation> = { en, ru }

const detect = (languages: readonly string[]): string =>
    languages.map(it => it.split('-')[0].toLowerCase()).find(it => it in TRANSLATIONS) ?? 'en'

/** The first language of the browser the app has, the translations are bundled, so the first render does not wait */
export const language = detect(typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language])

if (typeof document !== 'undefined') document.documentElement.lang = language

const plurals = new Intl.PluralRules(language)

/** The text of a key in the language, with the {{values}} in it. A count picks the plural form, e.g. key_one */
export const t = (key: string, values: Record<string, string | number> = {}): string => {
    const lookup = (it: string) => TRANSLATIONS[language][it] ?? TRANSLATIONS.en[it]
    const text = (typeof values.count === 'number' ? lookup(`${key}_${plurals.select(values.count)}`) ?? lookup(`${key}_other`) : undefined)
        ?? lookup(key) ?? key
    return text.replace(/\{\{\s*(\w+)\s*}}/g, (match, name: string) => name in values ? String(values[name]) : match)
}

/** Yesterday, today and tomorrow in words, the weekday within a week ahead, the date otherwise */
export const formatDueDate = (value: DateTime | string, locale = language): string => {
    const date = typeof value === 'string' ? DateTime.fromISO(value) : value
    const dayDiff = date.endOf('day').diff(DateTime.local().endOf('day'), 'days').days
    if (-1 <= dayDiff && dayDiff <= 1) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(dayDiff, 'day')
    return date.setLocale(locale).toFormat(1 < dayDiff && dayDiff <= 6 ? 'cccc' : 'dd.MM.yyyy')
}
