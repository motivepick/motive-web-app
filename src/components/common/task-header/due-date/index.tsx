import { faCalendar } from '@fortawesome/free-regular-svg-icons/faCalendar'
import Icon from '../../../Icon'
import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'
import { DateTime } from 'luxon'

import './styles.css'

type Props = {
    dimmedStyle: boolean
    value: DateTime
}

const classOf = (dueDate: DateTime | undefined, dimmedStyle: boolean): string => {
    if (dimmedStyle) return 'dimmed'
    if (dueDate && dueDate < DateTime.local().startOf('day')) return 'text-danger'
    if (dueDate?.hasSame(DateTime.local(), 'day')) return 'text-primary'
    return ''
}

const DueDate: FC<Props> = props => {
    const { dimmedStyle = false, value } = props
    const { t } = useTranslation()
    return (
        <span style={{ flexShrink: 0 }} className={classOf(value, dimmedStyle)}>
            <Icon icon={faCalendar}/> {t('dueDate', { date: value.toISODate() })}
        </span>
    )
}

export default DueDate
