import React, { FC } from 'react'
import { t } from '../../i18n'
import TaskInputWithSuggestion from './TaskInputWithSuggestion'

interface AddNewTaskProps {
    onAddNewTask: (name: string) => Promise<boolean>
}

const AddNewTask: FC<AddNewTaskProps> = ({ onAddNewTask }) => {
    return (
        <div className="mt-2">
            <TaskInputWithSuggestion onSubmit={onAddNewTask} placeholder={t('new.task')}/>
        </div>
    )
}

export default AddNewTask
