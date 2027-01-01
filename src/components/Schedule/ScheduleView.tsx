import React, { FC, useCallback, useMemo } from 'react'
import { DragDropContext, DraggableLocation, DropResult } from '@hello-pangea/dnd'
import { useTranslation } from 'react-i18next'
import { DateTime } from 'luxon'
import {
    useCloseTaskMutation,
    useCreateTaskMutation,
    useDeleteTaskMutation,
    useFetchScheduleQuery,
    useReopenTaskMutation,
    useRescheduleTaskMutation,
    useUpdateTaskMutation
} from '../../redux/api'
import { ITask, UpdateTaskRequest } from '../../models/appModel'
import { groupSchedule, moveInSchedule, SCHEDULE_FUTURE, SCHEDULE_OVERDUE } from '../../redux/taskLists'
import TaskListSkeleton from '../common/TaskListSkeleton'
import { userReallyChangedOrder } from '../../utils/dragAndDropUtils'
import DroppableTaskListWithHeader from './DroppableTaskListWithHeader'
import { extractDueDate } from '../../utils/extractDueDate'
import { useUndoToast } from '../common/UndoToast'
import { useToday } from '../../utils/useToday'

const NO_TASKS: ITask[] = []

const ScheduleView: FC = () => {
    const { t } = useTranslation()
    const showUndoToast = useUndoToast()

    // The schedule from the last visit or from the cache shows at once, and a fresh one replaces it when it arrives
    // eslint-disable-next-line no-undefined
    const { data: tasks = NO_TASKS, isLoading } = useFetchScheduleQuery(undefined, { refetchOnMountOrArgChange: true })
    const today = useToday()
    const groups = useMemo(() => groupSchedule(tasks, today), [tasks, today])
    const [updateTaskMutation] = useUpdateTaskMutation()
    const [rescheduleTaskMutation] = useRescheduleTaskMutation()
    const [closeTaskMutation] = useCloseTaskMutation()
    const [reopenTaskMutation] = useReopenTaskMutation()
    const [createTaskMutation] = useCreateTaskMutation()
    const [deleteTaskMutation] = useDeleteTaskMutation()

    const updateTaskPositionIndex = useCallback((result: DropResult) => {
        const { draggableId, source, destination } = result
        if (userReallyChangedOrder(source, destination as DraggableLocation) && destination!.droppableId !== SCHEDULE_OVERDUE) {
            const id = parseInt(draggableId)
            rescheduleTaskMutation({
                id,
                ...moveInSchedule(groups, {
                    sourceListId: source.droppableId,
                    taskId: id,
                    destinationListId: destination!.droppableId,
                    destinationIndex: destination!.index
                })
            })
        }
    }, [groups, rescheduleTaskMutation])

    const closeTask = useCallback(async (id: number) => {
        closeTaskMutation(id)
        showUndoToast(t('taskCompleted'), () => reopenTaskMutation(id))
    }, [closeTaskMutation, reopenTaskMutation, showUndoToast, t])

    const deleteTask = useCallback((id: number) => {
        deleteTaskMutation(id)
    }, [deleteTaskMutation])

    const updateTask = useCallback(async (id: number, request: UpdateTaskRequest) => {
        updateTaskMutation({ id, request })
    }, [updateTaskMutation])

    const addTaskTo = useCallback((day: DateTime) => (name: string) => {
        const task = extractDueDate(name)
        createTaskMutation({ name: task.name, dueDate: (task.dueDate ?? day.endOf('day').toUTC()).toISO() })
    }, [createTaskMutation])

    if (isLoading) return <TaskListSkeleton/>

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
