import React, { FC, KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import TaskInputWithSuggestion from './TaskInputWithSuggestion'

interface AddNewTaskProps {
    onAddNewTask: (event: KeyboardEvent<HTMLInputElement>) => Promise<void>
}

const AddNewTask: FC<AddNewTaskProps> = ({ onAddNewTask }) => {
    const { t } = useTranslation()
    return (
        <div className="mt-2">
            <TaskInputWithSuggestion onSubmit={onAddNewTask} placeholder={t('new.task')}/>
        </div>
    )
}

export default AddNewTask
