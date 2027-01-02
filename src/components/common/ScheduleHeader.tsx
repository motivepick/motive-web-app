import { faPlus } from '@fortawesome/free-solid-svg-icons/faPlus'
import Icon from '../Icon'
import React, { FC, PropsWithChildren } from 'react'
import { t } from '../../i18n'

interface Props {
    onAddTaskClick?: () => void
}

const ScheduleHeader: FC<PropsWithChildren<Props>> = ({ children, onAddTaskClick }) => {
    return (
        <div className="section-title">
            <span className="section-title-label schedule-header-label">{children}</span>
            {onAddTaskClick &&
                <button type="button" className="section-title-action" onClick={onAddTaskClick}>
                    <Icon icon={faPlus}/> {t('addTask')}
                </button>}
        </div>
    )
}

export default ScheduleHeader
