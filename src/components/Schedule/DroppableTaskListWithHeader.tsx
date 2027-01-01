import { DraggableChildrenFn, Droppable, DroppableProvided, DroppableStateSnapshot } from '@hello-pangea/dnd'
import React, { FC, KeyboardEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ITask, TASK_LIST_ID, UpdateTaskRequest } from '../../models/appModel'
import ScheduleHeader from '../common/ScheduleHeader'
import Task from '.././Inbox/Task'
import { forgetUnsavedText, newTaskKey, unsavedText } from '../../redux/unsaved'
import { useNewTaskInput } from '../common/useNewTaskInput'

import './DroppableTaskListWithHeader.css'

interface SectionedDroppableTaskListProps {
    droppableId: string
    header?: string
    isDraggable?: boolean
    isDropDisabled?: boolean
    showDueDate?: boolean
    tasks: ITask[]
    onSaveTask: (id: number, request: UpdateTaskRequest) => Promise<boolean>
    onTaskClose: (id: number) => void
    onTaskDelete: (id: number) => void
    onTaskMove?: (id: number) => void
    moveLabel?: string
    // Whether the task was saved
    onAddTask?: (name: string) => Promise<boolean>
}

const noop: DraggableChildrenFn = () => null

const getBackgroundColorClassName = (dropSnapshot: DroppableStateSnapshot): string => {
    if (dropSnapshot.isDraggingOver) return 'dragging-over'
    if (dropSnapshot.draggingFromThisWith) return 'dragging-from'
    return ''
}

const TaskList = ({
                      droppableId,
                      innerRef,
                      droppableProps,
                      placeholder,
                      isDraggable,
                      showDueDate,
                      tasks,
                      onTaskClose,
                      onTaskDelete,
                      onTaskMove,
                      moveLabel,
                      onSaveTask
}: SectionedDroppableTaskListProps & DroppableProvided) =>
    <div {...droppableProps} ref={innerRef}>
        {tasks.map((task, index) =>
            <Task
                draggableId={task.id.toString()}
                isDraggable={isDraggable || false}
                key={task.id}
                index={index}
                id={task.id!}
                name={task.name!}
                description={task.description}
                dueDate={task.dueDate}
                showDueDate={showDueDate}
                closed={droppableId === TASK_LIST_ID.CLOSED}
                onTaskClose={onTaskClose}
                onTaskDelete={onTaskDelete}
                onTaskMove={onTaskMove}
                moveLabel={moveLabel}
                saveTask={onSaveTask}
            >
                {noop}
            </Task>
        )}
        {placeholder}
    </div>

interface AddTaskInputProps {
    inputKey: string
    onAddTask: (name: string) => Promise<boolean>
    onDone: () => void
    onFailedAway: () => void
}

const AddTaskInput: FC<AddTaskInputProps> = ({ inputKey, onAddTask, onDone, onFailedAway }) => {
    const { t } = useTranslation()
    const { defaultValue, onInput, submit } = useNewTaskInput(inputKey, onAddTask, onFailedAway)
    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && e.currentTarget.value.trim()) {
            submit(e.currentTarget)
        } else if (e.key === 'Escape') {
            forgetUnsavedText(inputKey)
            onDone()
        }
    }
    return (
        <input
            className="form-control task-input"
            type="text"
            placeholder={t('new.task')}
            defaultValue={defaultValue}
            onInput={onInput}
            onKeyDown={handleKeyDown}
            onBlur={e => !e.currentTarget.value.trim() && onDone()}
            autoFocus
        />
    )
}

const DroppableTaskListWithHeader: FC<SectionedDroppableTaskListProps> = (props) => {
    const { droppableId, header, isDropDisabled, tasks, onAddTask } = props
    const inputKey = newTaskKey(droppableId)
    // Also when a task typed here was not saved, so its text is not lost
    const [addingTask, setAddingTask] = useState(() => unsavedText(inputKey) !== undefined)
    return (
        <>
            {header && <ScheduleHeader onAddTaskClick={onAddTask && (() => setAddingTask(true))}>{header}</ScheduleHeader>}
            <Droppable droppableId={droppableId} isDropDisabled={isDropDisabled || false}>
                {(dropProvided: DroppableProvided, dropSnapshot: DroppableStateSnapshot) =>
                    header
                        // The input is the first card of the day, an empty day holds just the input
                        ? <div className={`task-list-container ${tasks.length === 0 && !addingTask ? 'empty' : ''} ${getBackgroundColorClassName(dropSnapshot)}`}>
                            {onAddTask && addingTask && <AddTaskInput inputKey={inputKey} onAddTask={onAddTask} onDone={() => setAddingTask(false)} onFailedAway={() => setAddingTask(true)}/>}
                            <TaskList {...dropProvided} {...props} />
                        </div>
                        : <TaskList {...dropProvided} {...props} />}
            </Droppable>
        </>
    )
}

export default DroppableTaskListWithHeader
