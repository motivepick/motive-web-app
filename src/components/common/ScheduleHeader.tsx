import { faPlus } from '@fortawesome/free-solid-svg-icons/faPlus'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import React, { FC, PropsWithChildren } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
    onAddTaskClick?: () => void
}

const ScheduleHeader: FC<PropsWithChildren<Props>> = ({ children, onAddTaskClick }) => {
    const { t } = useTranslation()
    return (
        <div className="section-title">
            <span className="section-title-label schedule-header-label">{children}</span>
            {onAddTaskClick &&
                <button type="button" className="section-title-action" onClick={onAddTaskClick}>
                    <FontAwesomeIcon icon={faPlus}/> {t('addTask')}
                </button>}
        </div>
    )
}

export default ScheduleHeader
