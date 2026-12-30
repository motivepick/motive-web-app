import React, { MouseEventHandler } from 'react'
import { useTranslation } from 'react-i18next'
import { TASK_LIST_ID } from '../../models/appModel'

interface Props {
    showNumberOfTasks?: boolean
    numberOfTasks: number;
    taskListId: string;
    onToggleOpenClosedTasks: MouseEventHandler;
}

const TasksSubtitle: React.FC<Props> = props => {
    const { t } = useTranslation()
    const { showNumberOfTasks, numberOfTasks, taskListId, onToggleOpenClosedTasks } = props
    return (
        <div className="section-title">
            <span className="section-title-label">{showNumberOfTasks !== false && t('numberOfTasks', { count: numberOfTasks })}</span>
            <button type="button" className="section-title-action" onClick={onToggleOpenClosedTasks}>
                {t(taskListId === TASK_LIST_ID.CLOSED ? 'showOpenTasks' : 'showClosedTasks')}
            </button>
        </div>
    )
}

export default TasksSubtitle
