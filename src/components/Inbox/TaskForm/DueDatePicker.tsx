import { faCalendar } from '@fortawesome/free-regular-svg-icons/faCalendar'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { DateTime } from 'luxon'
import React, { FC, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'

import './DueDatePicker.css'

interface Props {
    value: DateTime | null
    onChange: (date: DateTime | null) => void
}

const QUICK_OPTIONS: { key: string, date: () => DateTime }[] = [
    { key: 'dueDatePicker.today', date: () => DateTime.local() },
    { key: 'dueDatePicker.tomorrow', date: () => DateTime.local().plus({ days: 1 }) },
    { key: 'dueDatePicker.nextWeek', date: () => DateTime.local().plus({ weeks: 1 }).startOf('week') }
]

const MIN_YEAR = 1900

const openPicker = (e: MouseEvent<HTMLInputElement>) => {
    try {
        (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()
    } catch {
        // Older browsers open the picker natively (or let the user type the date)
    }
}

export const DueDatePicker: FC<Props> = ({ value, onChange }) => {
    const { t } = useTranslation()
    const activeOption = value ? QUICK_OPTIONS.find(it => value.hasSame(it.date(), 'day')) : undefined
    const customDateSelected = value !== null && activeOption === undefined

    const handleDateInputChange = (isoDate: string) => {
        if (!isoDate) {
            onChange(null)
            return
        }
        const date = DateTime.fromISO(isoDate)
        if (date.isValid && date.year >= MIN_YEAR) {
            onChange(date)
        }
    }

    return (
        <div className="due-date-picker" data-testid="due-date-picker">
            {QUICK_OPTIONS.map(option =>
                <button
                    key={option.key}
                    type="button"
                    className={`btn btn-sm ${option === activeOption ? 'btn-primary' : 'btn-outline-secondary'}`}
                    aria-pressed={option === activeOption}
                    onClick={() => onChange(option.date())}
                >
                    {t(option.key)}
                </button>
            )}
            <label className={`btn btn-sm due-date-picker-calendar ${customDateSelected ? 'btn-primary' : 'btn-outline-secondary'}`}>
                <FontAwesomeIcon icon={faCalendar}/> {customDateSelected ? t('dueDate', { date: value.toISODate() }) : t('dueDatePicker.pickDate')}
                <input
                    type="date"
                    value={value?.toISODate() ?? ''}
                    onClick={openPicker}
                    onChange={e => handleDateInputChange(e.target.value)}
                    aria-label={t('dueDatePicker.pickDate')}
                    data-testid="input-date"
                />
            </label>
            {value &&
                <button type="button" className="btn btn-sm btn-link text-secondary text-decoration-none" onClick={() => onChange(null)}>
                    <FontAwesomeIcon icon={faXmark}/> {t('dueDatePicker.noDate')}
                </button>}
        </div>
    )
}
