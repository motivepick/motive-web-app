import { DraggableChildrenFn, Droppable, DroppableProvided, DroppableStateSnapshot } from '@hello-pangea/dnd'
import React, { FC, KeyboardEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ITask, TASK_LIST_ID, UpdateTaskRequest } from '../../models/appModel'
import ScheduleHeader from '../common/ScheduleHeader'
import Task from '.././Inbox/Task'

import './DroppableTaskListWithHeader.css'

interface SectionedDroppableTaskListProps {
    droppableId: string
    header?: string
    isDraggable?: boolean
    isDropDisabled?: boolean
    showDueDate?: boolean
    tasks: ITask[]
    onSaveTask: (id: number, request: UpdateTaskRequest) => void
    onTaskClose: (id: number) => void
    onTaskDelete: (id: number) => void
    onTaskMove?: (id: number) => void
    moveLabel?: string
    onAddTask?: (name: string) => void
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

const AddTaskInput: FC<{ onAddTask: (name: string) => void, onDone: () => void }> = ({ onAddTask, onDone }) => {
    const { t } = useTranslation()
    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        const input = e.currentTarget
        if (e.key === 'Enter' && input.value.trim()) {
            onAddTask(input.value.trim())
            input.value = ''
        } else if (e.key === 'Escape') {
            onDone()
        }
    }
    return (
        <input
            className="form-control task-input"
            type="text"
            placeholder={t('new.task')}
            onKeyDown={handleKeyDown}
            onBlur={e => !e.currentTarget.value.trim() && onDone()}
            autoFocus
        />
    )
}

const DroppableTaskListWithHeader: FC<SectionedDroppableTaskListProps> = (props) => {
    const { droppableId, header, isDropDisabled, tasks, onAddTask } = props
    const [addingTask, setAddingTask] = useState(false)
    return (
        <>
            {header && <ScheduleHeader onAddTaskClick={onAddTask && (() => setAddingTask(true))}>{header}</ScheduleHeader>}
            <Droppable droppableId={droppableId} isDropDisabled={isDropDisabled || false}>
                {(dropProvided: DroppableProvided, dropSnapshot: DroppableStateSnapshot) =>
                    header
                        // The input is the first card of the day, an empty day holds just the input
                        ? <div className={`task-list-container ${tasks.length === 0 && !addingTask ? 'empty' : ''} ${getBackgroundColorClassName(dropSnapshot)}`}>
                            {onAddTask && addingTask && <AddTaskInput onAddTask={onAddTask} onDone={() => setAddingTask(false)}/>}
                            <TaskList {...dropProvided} {...props} />
                        </div>
                        : <TaskList {...dropProvided} {...props} />}
            </Droppable>
        </>
    )
}

export default DroppableTaskListWithHeader
