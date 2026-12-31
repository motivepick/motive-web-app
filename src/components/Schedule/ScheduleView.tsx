import React, { FC, useCallback } from 'react'
import { DragDropContext, DraggableLocation, DropResult } from '@hello-pangea/dnd'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'
import { DateTime } from 'luxon'
import { AppDispatch, RootState } from '../../redux/store'
import {
    useCloseTaskMutation,
    useCreateTaskMutation,
    useDeleteTaskMutation,
    useFetchScheduleQuery,
    useReopenTaskMutation,
    useUpdateTaskMutation,
    useUpdateTasksOrderAsyncMutation
} from '../../redux/api'
import { SCHEDULE_WEEK_TASK_LIST_IDS, TASK_LIST_ID, UpdateTaskRequest } from '../../models/appModel'
import TaskListSkeleton from '../common/TaskListSkeleton'
import { userReallyChangedOrder } from '../../utils/dragAndDropUtils'
import DroppableTaskListWithHeader from './DroppableTaskListWithHeader'
import { updateScheduleTasksOrder } from '../../redux/reducers/tasksSlice'
import { extractDueDate } from '../../utils/extractDueDate'
import { useUndoToast } from '../common/UndoToast'

const ScheduleView: FC = () => {
    const { t } = useTranslation()
    const dispatch = useDispatch<AppDispatch>()
    const showUndoToast = useUndoToast()

    const byId = useSelector((state: RootState) => state.tasks.byId)
    const schedule = useSelector((state: RootState) => state.tasks.taskLists)
    // The schedule from the last visit or from the cache shows at once, and a fresh one replaces it when it arrives
    // eslint-disable-next-line no-undefined
    const { isLoading } = useFetchScheduleQuery(undefined, { refetchOnMountOrArgChange: true })
    const [updateTaskMutation] = useUpdateTaskMutation()
    const [updateTasksOrderAsyncMutation] = useUpdateTasksOrderAsyncMutation()
    const [closeTaskMutation] = useCloseTaskMutation()
    const [reopenTaskMutation] = useReopenTaskMutation()
    const [createTaskMutation] = useCreateTaskMutation()
    const [deleteTaskMutation] = useDeleteTaskMutation()

    const updateTaskPositionIndex = useCallback((result: DropResult) => {
        const { draggableId, source, destination } = result
        if (userReallyChangedOrder(source, destination as DraggableLocation)) {
            const newDay = destination!.droppableId
            if (newDay !== TASK_LIST_ID.SCHEDULE_OVERDUE) {
                dispatch(updateScheduleTasksOrder({
                    sourceListId: source.droppableId,
                    taskId: parseInt(draggableId),
                    destinationListId: destination!.droppableId,
                    destinationIndex: destination!.index
                }))
            }
        }
    }, [dispatch, updateTasksOrderAsyncMutation])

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
        createTaskMutation({ name: task.name, dueDate: task.dueDate ?? day.endOf('day').toUTC() })
    }, [createTaskMutation])

    if (isLoading) return <TaskListSkeleton/>

    const overdueTasks = schedule[TASK_LIST_ID.SCHEDULE_OVERDUE].allIds.map(id => byId[id])

    return (
        <DragDropContext onDragEnd={updateTaskPositionIndex}>
            {overdueTasks.length > 0 &&
                <DroppableTaskListWithHeader
                    droppableId={TASK_LIST_ID.SCHEDULE_OVERDUE}
                    isDraggable
                    isDropDisabled
                    header={t('overdueTasks')}
                    tasks={overdueTasks}
                    onTaskClose={closeTask}
                    onTaskDelete={deleteTask}
                    onSaveTask={updateTask}
                />}
            {
                SCHEDULE_WEEK_TASK_LIST_IDS.map(day =>
                    <DroppableTaskListWithHeader
                        key={day}
                        droppableId={day}
                        isDraggable
                        showDueDate={false}
                        header={t('dueDate', { date: schedule[day].meta.fromIncl })}
                        tasks={schedule[day].allIds.map(id => byId[id])}
                        onTaskClose={closeTask}
                        onTaskDelete={deleteTask}
                        onSaveTask={updateTask}
                        onAddTask={addTaskTo(schedule[day].meta.fromIncl)}
                    />)
            }
            <DroppableTaskListWithHeader
                droppableId={TASK_LIST_ID.SCHEDULE_FUTURE}
                isDraggable
                header={t('futureTasks')}
                tasks={schedule[TASK_LIST_ID.SCHEDULE_FUTURE].allIds.map(id => byId[id])}
                onTaskClose={closeTask}
                onTaskDelete={deleteTask}
                onSaveTask={updateTask}
            />
        </DragDropContext>
    )
}

export default ScheduleView
