import React from 'react'
import { useTranslation } from 'react-i18next'
import { TASK_LIST_ID, TaskListType } from '../../models/appModel'

interface Props {
    showNumberOfTasks?: boolean
    numberOfTasks: number
    taskListId: TaskListType
    onShowList: (taskListId: TaskListType) => void
}

const TasksSubtitle: React.FC<Props> = props => {
    const { t } = useTranslation()
    const { showNumberOfTasks, numberOfTasks, taskListId, onShowList } = props
    const count = showNumberOfTasks !== false && t('numberOfTasks', { count: numberOfTasks })
    const action = (list: TaskListType, label: string) =>
        <button type="button" className="section-title-action" onClick={() => onShowList(list)}>{t(label)}</button>
    return (
        <div className="section-title">
            <span className="section-title-label">
                {taskListId === TASK_LIST_ID.LATER ? [t('laterTasks'), count].filter(Boolean).join(' · ') : count}
            </span>
            {taskListId === TASK_LIST_ID.INBOX
                ? <span className="section-title-actions">
                    {action(TASK_LIST_ID.LATER, 'showLaterTasks')}
                    {action(TASK_LIST_ID.CLOSED, 'showClosedTasks')}
                </span>
                : action(TASK_LIST_ID.INBOX, 'showOpenTasks')}
        </div>
    )
}

export default TasksSubtitle
