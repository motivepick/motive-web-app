import { faNoteSticky } from '@fortawesome/free-regular-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import React, { FC } from 'react'
import type { DateTime } from 'luxon'
import DueDate from '../common/task-header/due-date'

import './Task.css'

interface TaskItemProps {
    description?: string | null
    dueDate?: DateTime | null
    closed: boolean
}

const TaskStatusBar: FC<TaskItemProps> = props => {
    const { description, dueDate, closed } = props
    return (
        <div className="text-secondary" style={{ display: 'flex', gap: '16px', fontSize: '.875em' }}>
            {dueDate && <DueDate dimmedStyle={closed} value={dueDate}/>}
            {description && <span
                className={`task-status-description${closed ? ' dimmed' : ''}`}
                style={{ textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: '500px' }}
            >
                <FontAwesomeIcon icon={faNoteSticky} data-testid="description-icon"/> {description}
            </span>}
        </div>
    )
}

export default TaskStatusBar
