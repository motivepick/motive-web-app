import React, { FC, useCallback, useMemo } from 'react'
import { DragDropContext, DraggableLocation, DropResult } from '@hello-pangea/dnd'
import { useTranslation } from 'react-i18next'
import { DateTime } from 'luxon'
import { UpdateTaskRequest } from '../../models/appModel'
import { useSchedule, useTasks, useTasksPulled } from '../../sync/TasksContext'
import { groupSchedule, moveInSchedule, SCHEDULE_FUTURE, SCHEDULE_OVERDUE } from '../../redux/taskLists'
import TaskListSkeleton from '../common/TaskListSkeleton'
import { userReallyChangedOrder } from '../../utils/dragAndDropUtils'
import DroppableTaskListWithHeader from './DroppableTaskListWithHeader'
import { extractDueDate } from '../../utils/extractDueDate'
import { useUndoToast } from '../common/UndoToast'
import { useToday } from '../../utils/useToday'

const ScheduleView: FC = () => {
    const { t } = useTranslation()
    const showUndoToast = useUndoToast()

    const tasks = useTasks()
    const pulled = useTasksPulled()
    const scheduled = useSchedule()
    const today = useToday()
    const groups = useMemo(() => groupSchedule(scheduled, today), [scheduled, today])

    const updateTaskPositionIndex = useCallback((result: DropResult) => {
        const { draggableId, source, destination } = result
        if (userReallyChangedOrder(source, destination as DraggableLocation) && destination!.droppableId !== SCHEDULE_OVERDUE) {
            const { others, index, dueDate } = moveInSchedule(groups, {
                sourceListId: source.droppableId,
                taskId: draggableId,
                destinationListId: destination!.droppableId,
                destinationIndex: destination!.index
            })
            tasks.reschedule(draggableId, others, index, dueDate)
        }
    }, [groups, tasks])

    const closeTask = useCallback((id: string) => {
        tasks.close(id)
        showUndoToast(t('taskCompleted'), () => tasks.reopen(id))
    }, [tasks, showUndoToast, t])

    const deleteTask = useCallback((id: string) => {
        tasks.delete(id)
    }, [tasks])

    const updateTask = useCallback((id: string, request: UpdateTaskRequest) => tasks.update(id, request), [tasks])

    const addTaskTo = useCallback((day: DateTime) => (name: string) => {
        const task = extractDueDate(name)
        return tasks.create(task.name, (task.dueDate ?? day.endOf('day').toUTC()).toISO())
    }, [tasks])

    if (!pulled && scheduled.length === 0) return <TaskListSkeleton/>

    const overdue = groups.find(it => it.id === SCHEDULE_OVERDUE)!
    const future = groups.find(it => it.id === SCHEDULE_FUTURE)!
    const days = groups.filter(it => it !== overdue && it !== future)

    return (
        <DragDropContext onDragEnd={updateTaskPositionIndex}>
            {overdue.tasks.length > 0 &&
                <DroppableTaskListWithHeader
                    droppableId={overdue.id}
                    isDraggable
                    isDropDisabled
                    header={t('overdueTasks')}
                    tasks={overdue.tasks}
                    onTaskClose={closeTask}
                    onTaskDelete={deleteTask}
                    onSaveTask={updateTask}
                />}
            {
                days.map(day =>
                    <DroppableTaskListWithHeader
                        key={day.id}
                        droppableId={day.id}
                        isDraggable
                        showDueDate={false}
                        header={t('dueDate', { date: day.start })}
                        tasks={day.tasks}
                        onTaskClose={closeTask}
                        onTaskDelete={deleteTask}
                        onSaveTask={updateTask}
                        onAddTask={addTaskTo(day.start!)}
                    />)
            }
            <DroppableTaskListWithHeader
                droppableId={future.id}
                isDraggable
                header={t('futureTasks')}
                tasks={future.tasks}
                onTaskClose={closeTask}
                onTaskDelete={deleteTask}
                onSaveTask={updateTask}
            />
        </DragDropContext>
    )
}

export default ScheduleView
