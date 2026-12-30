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
        <div className="row align-items-center" style={{ padding: '10px 4px 6px 4px', textTransform: 'uppercase', fontSize: '80%' }}>
            <div className="col" style={{ color: '#8E8E93' }}>{children}</div>
            {onAddTaskClick &&
                <div className="col-auto">
                    <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-secondary"
                        style={{ fontSize: 'inherit', textTransform: 'inherit', textDecoration: 'none' }}
                        onClick={onAddTaskClick}
                    >
                        <FontAwesomeIcon icon={faPlus}/> {t('addTask')}
                    </button>
                </div>}
        </div>
    )
}

export default ScheduleHeader
