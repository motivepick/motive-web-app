import i18n, { InitOptions } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { I18N_DEBUG } from './config'
import { DateTime } from 'luxon'
import en from './locales/en/translation.json'
import ru from './locales/ru/translation.json'

// The translations are bundled rather than fetched, so the first render does not wait for them
const i18nOptions: InitOptions = {
    resources: {
        en: { translation: en },
        ru: { translation: ru }
    },
    initImmediate: false,
    load: 'languageOnly',
    fallbackLng: 'en',
    debug: I18N_DEBUG,

    keySeparator: 'false',

    interpolation: {
        escapeValue: false,
        formatSeparator: ','
    },

    detection: {
        order: ['navigator', 'querystring', 'cookie', 'localStorage', 'htmlTag', 'path', 'subdomain']
    }
}

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init(i18nOptions)
    .then(() => document.documentElement.lang = i18n.resolvedLanguage || i18n.language)

i18n.services.formatter?.add('DATE_SHORT_RELATIVE', (value, lng) => {
    const date = DateTime.fromISO(value)
    const dayDiff = date.endOf('day').diff(DateTime.local().endOf('day'), 'days').days
    if (-1 <= dayDiff && dayDiff <= 1) return i18n.t('yesterdayTodayOrTomorrow', { val: dayDiff, numeric: 'auto' })
    return date.setLocale(lng as string).toFormat(1 < dayDiff && dayDiff <= 6 ? 'cccc' : 'dd.MM.yyyy')
})

export default i18n
