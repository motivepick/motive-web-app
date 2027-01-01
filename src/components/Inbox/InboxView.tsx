import React, { FC, useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { fetchTaskLists, setTaskListId, toggleTaskListId } from '../../redux/reducers/tasksSlice'
import { AppDispatch } from '../../redux/store'
import {
    useCloseTaskMutation,
    useCreateTaskMutation,
    useDeleteTaskMutation,
    useReopenTaskMutation,
    useUpdateTaskMutation,
    useUpdateTasksOrderAsyncMutation
} from '../../redux/api'
import DroppableTaskListWithHeader from '../Schedule/DroppableTaskListWithHeader'
import AddNewTask from './AddNewTask'
import { extractDueDate } from '../../utils/extractDueDate'
import TaskListSkeleton from '../common/TaskListSkeleton'
import TasksSubtitle from '../common/TasksSubtitle'
import { DragDropContext, OnDragEndResponder } from '@hello-pangea/dnd'
import { userReallyChangedOrder } from '../../utils/dragAndDropUtils'
import { TASK_LIST_ID, UpdateTaskRequest } from '../../models/appModel'
import { selectTaskListId, selectTaskListLength, selectTaskListStatus, selectTaskListTasks, selectTaskListTotalElements } from '../../redux/selectors/selectors'
import { DEFAULT_LIMIT } from '../../config'
import NoTasksImage from '../common/NoTasksImage'
import { useTranslation } from 'react-i18next'
import { useUndoToast } from '../common/UndoToast'
import { DateTime } from 'luxon'
import { DayStrip, OverDayProvider, useDayStripHover } from './DayStrip'
import { useLoadMore } from '../common/useLoadMore'

const InboxView: FC = () => {
    const { t } = useTranslation()
    const showUndoToast = useUndoToast()
    const taskListId = useSelector(selectTaskListId)
    const taskListStatus = useSelector(selectTaskListStatus)

    const [createTaskMutation] = useCreateTaskMutation()
    const [closeTaskMutation] = useCloseTaskMutation()
    const [reopenTaskMutation] = useReopenTaskMutation()
    const [updateTaskMutation] = useUpdateTaskMutation()
    const [updateTasksOrderAsyncMutation] = useUpdateTasksOrderAsyncMutation()
    const [deleteTaskMutation] = useDeleteTaskMutation()

    const dispatch = useDispatch<AppDispatch>()

    const onAddNewTask = useCallback(async (e: React.KeyboardEvent<HTMLInputElement>) => {
        const task = extractDueDate((e.target as HTMLInputElement).value.trim())
        dispatch(setTaskListId(TASK_LIST_ID.INBOX))
        createTaskMutation(task)
    }, [dispatch, setTaskListId, createTaskMutation])

    const closeOrReopenTask = useCallback(async (id: number) => {
        if (taskListId === TASK_LIST_ID.INBOX) {
            closeTaskMutation(id)
            showUndoToast(t('taskCompleted'), () => reopenTaskMutation(id))
        } else {
            reopenTaskMutation(id)
        }
    }, [taskListId, closeTaskMutation, reopenTaskMutation, showUndoToast, t])

    const deleteTask = useCallback((id: number) => {
        deleteTaskMutation(id)
    }, [deleteTaskMutation])

    const updateTask = useCallback(async (id: number, request: UpdateTaskRequest) => {
        updateTaskMutation({ id, request })
    }, [updateTaskMutation])

    const taskListTasks = useSelector(selectTaskListTasks)
    const [dragging, setDragging] = useState(false)
    const dayStripHover = useDayStripHover(dragging)
    const hoveredDay = useRef<string | null>(null)
    hoveredDay.current = dayStripHover.day

    const scheduleTask = useCallback((id: number, day: string) => {
        const task = taskListTasks.find(it => it.id === id)
        const previousDueDate = task?.dueDate ?? null
        const dueDate = DateTime.fromISO(day).endOf('day')
        if (previousDueDate && DateTime.fromISO(previousDueDate).hasSame(dueDate, 'day')) return
        updateTaskMutation({ id, request: { dueDate: dueDate.toUTC() } })
        showUndoToast(t('scheduledFor', { date: t('dueDate', { date: day }) }), () => updateTaskMutation({
            id,
            request: previousDueDate ? { dueDate: DateTime.fromISO(previousDueDate) } : { deleteDueDate: true }
        }))
    }, [taskListTasks, updateTaskMutation, showUndoToast, t])

    const updateTaskPositionIndex: OnDragEndResponder = useCallback((result) => {
        const { draggableId, source, destination } = result
        setDragging(false)
        if (hoveredDay.current) {
            scheduleTask(parseInt(draggableId), hoveredDay.current)
        } else if (userReallyChangedOrder(source, destination)) {
            updateTasksOrderAsyncMutation({
                sourceListId: source.droppableId,
                taskId: parseInt(draggableId),
                destinationListId: source.droppableId,
                destinationIndex: destination!.index
            })
        }
    }, [updateTasksOrderAsyncMutation, scheduleTask])

    const onToggleOpenClosedTasks = useCallback(() => dispatch(toggleTaskListId()), [dispatch, toggleTaskListId])

    useEffect(() => {
        if (taskListStatus === 'IDLE' || taskListStatus === 'STALE') dispatch(fetchTaskLists({ type: taskListId, offset: 0, limit: DEFAULT_LIMIT }))
    }, [taskListStatus, taskListId])

    const taskListTotalElements = useSelector(selectTaskListTotalElements)
    const taskListLength = useSelector(selectTaskListLength)

    const initialized = ['SUCCEEDED', 'FAILED', 'STALE'].includes(taskListStatus) || taskListLength > 0
    const hasMore = taskListTasks.length < taskListTotalElements
    const loadingMore = taskListStatus === 'PENDING'
    const loadMore = useCallback(
        () => dispatch(fetchTaskLists({ type: taskListId, offset: taskListLength, limit: DEFAULT_LIMIT })),
        [dispatch, taskListId, taskListLength]
    )
    const listEnd = useLoadMore({ hasMore, loading: loadingMore, failed: taskListStatus === 'FAILED', loadMore })
    return (
        <>
            <AddNewTask onAddNewTask={onAddNewTask}/>
            <TasksSubtitle
                showNumberOfTasks={initialized}
                numberOfTasks={taskListTotalElements}
                taskListId={taskListId}
                onToggleOpenClosedTasks={onToggleOpenClosedTasks}
            />
            {initialized ? <DragDropContext
                onDragStart={() => setDragging(taskListId === TASK_LIST_ID.INBOX)}
                onDragEnd={updateTaskPositionIndex}
                autoScrollerOptions={{ disabled: dayStripHover.nearStrip }}
            >
                {taskListStatus === 'SUCCEEDED' && taskListTotalElements === 0 && <NoTasksImage/>}
                {taskListTasks.length > 0 &&
                    <OverDayProvider value={dayStripHover.day !== null}>
                    <DroppableTaskListWithHeader
                        droppableId={taskListId}
                        isDraggable
                        tasks={taskListTasks}
                        onSaveTask={updateTask}
                        onTaskClose={closeOrReopenTask}
                        onTaskDelete={deleteTask}
                    />
                    </OverDayProvider>}
                {hasMore && <div ref={listEnd}>
                    {loadingMore
                        ? <TaskListSkeleton count={2}/>
                        // Shown only if the next page did not load by itself, e.g. after a network error
                        : <button type="button" className="btn btn-outline-secondary w-100" onClick={loadMore}>{t('showMore')}</button>}
                </div>}
                <DayStrip visible={dragging} activeDay={dayStripHover.day}/>
            </DragDropContext> : <TaskListSkeleton/>}
        </>
    )
}

export default InboxView
