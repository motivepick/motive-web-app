import React, { FC, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'
import {
    useCloseTaskMutation,
    useCreateTaskMutation,
    useDeleteTaskMutation,
    useFetchTaskListQuery,
    useLoadMoreTasksMutation,
    useMoveTaskMutation,
    useReopenTaskMutation,
    useUpdateTaskMutation
} from '../../redux/api'
import DroppableTaskListWithHeader from '../Schedule/DroppableTaskListWithHeader'
import AddNewTask from './AddNewTask'
import { extractDueDate } from '../../utils/extractDueDate'
import TaskListSkeleton from '../common/TaskListSkeleton'
import TasksSubtitle from '../common/TasksSubtitle'
import { DragDropContext, OnDragEndResponder } from '@hello-pangea/dnd'
import { userReallyChangedOrder } from '../../utils/dragAndDropUtils'
import { ITask, TASK_LIST_ID, TaskListType, UpdateTaskRequest } from '../../models/appModel'
import NoTasksImage from '../common/NoTasksImage'
import { useTranslation } from 'react-i18next'
import { useUndoToast } from '../common/UndoToast'
import { DateTime } from 'luxon'
import { DayStrip, OverDayProvider, useDayStripHover } from './DayStrip'
import { useLoadMore } from '../common/useLoadMore'

const NO_TASKS: ITask[] = []

const InboxView: FC = () => {
    const { t } = useTranslation()
    const showUndoToast = useUndoToast()
    const navigate = useNavigate()
    const closed = useMatch('/closed')
    const later = useMatch('/later')
    const taskListId = closed ? TASK_LIST_ID.CLOSED : later ? TASK_LIST_ID.LATER : TASK_LIST_ID.INBOX
    // Not data, which for a moment would be the previous list, e.g. the open tasks shown as closed
    const { currentData: taskList, isError } = useFetchTaskListQuery(taskListId)
    const taskListTasks = taskList?.tasks ?? NO_TASKS
    const taskListTotalElements = taskList?.totalElements ?? 0

    const [createTaskMutation] = useCreateTaskMutation()
    const [closeTaskMutation] = useCloseTaskMutation()
    const [reopenTaskMutation] = useReopenTaskMutation()
    const [updateTaskMutation] = useUpdateTaskMutation()
    const [moveTaskMutation] = useMoveTaskMutation()
    const [deleteTaskMutation] = useDeleteTaskMutation()
    const [loadMoreTasks, { isLoading: loadingMore, isError: loadMoreFailed, reset: resetLoadMore }] = useLoadMoreTasksMutation()
    // Only on another list: reset is a new function after every load, and resetting a loading page would load it again
    const onTaskListChange = useEffectEvent(resetLoadMore)
    useEffect(() => onTaskListChange(), [taskListId])

    const onAddNewTask = useCallback(async (e: React.KeyboardEvent<HTMLInputElement>) => {
        const { name, dueDate } = extractDueDate((e.target as HTMLInputElement).value.trim())
        // The new task is open, so it shows among the open tasks
        navigate('/')
        createTaskMutation({ name, dueDate: dueDate?.toISO() ?? null })
    }, [navigate, createTaskMutation])

    const closeOrReopenTask = useCallback(async (id: number) => {
        if (taskListId !== TASK_LIST_ID.CLOSED) {
            closeTaskMutation(id)
            showUndoToast(t('taskCompleted'), () => reopenTaskMutation(id))
        } else {
            reopenTaskMutation(id)
        }
    }, [taskListId, closeTaskMutation, reopenTaskMutation, showUndoToast, t])

    const deleteTask = useCallback((id: number) => {
        deleteTaskMutation(id)
    }, [deleteTaskMutation])

    // Between the inbox and the later tasks, the task goes on top of the other list and comes back to its place on undo
    const moveToOtherList = useCallback((id: number) => {
        const from = taskListId
        const to = from === TASK_LIST_ID.INBOX ? TASK_LIST_ID.LATER : TASK_LIST_ID.INBOX
        const index = taskListTasks.findIndex(it => it.id === id)
        moveTaskMutation({ sourceListId: from, taskId: id, destinationListId: to, destinationIndex: 0 })
        showUndoToast(t(to === TASK_LIST_ID.LATER ? 'movedToLater' : 'movedToTasks'), () => moveTaskMutation({
            sourceListId: to,
            taskId: id,
            destinationListId: from,
            destinationIndex: Math.max(index, 0)
        }))
    }, [taskListId, taskListTasks, moveTaskMutation, showUndoToast, t])

    const updateTask = useCallback(async (id: number, request: UpdateTaskRequest) => {
        updateTaskMutation({ id, request })
    }, [updateTaskMutation])

    const [dragging, setDragging] = useState(false)
    const dayStripHover = useDayStripHover(dragging)
    const hoveredDay = useRef<string | null>(null)
    useLayoutEffect(() => {
        hoveredDay.current = dayStripHover.day
    })

    const scheduleTask = useCallback((id: number, day: string) => {
        const task = taskListTasks.find(it => it.id === id)
        const previousDueDate = task?.dueDate ?? null
        const dueDate = DateTime.fromISO(day).endOf('day')
        if (previousDueDate && DateTime.fromISO(previousDueDate).hasSame(dueDate, 'day')) return
        updateTaskMutation({ id, request: { dueDate: dueDate.toUTC().toISO() } })
        showUndoToast(t('scheduledFor', { date: t('dueDate', { date: day }) }), () => updateTaskMutation({
            id,
            request: previousDueDate ? { dueDate: previousDueDate } : { deleteDueDate: true }
        }))
    }, [taskListTasks, updateTaskMutation, showUndoToast, t])

    const updateTaskPositionIndex: OnDragEndResponder = useCallback((result) => {
        const { draggableId, source, destination } = result
        setDragging(false)
        if (hoveredDay.current) {
            scheduleTask(parseInt(draggableId), hoveredDay.current)
        } else if (userReallyChangedOrder(source, destination)) {
            moveTaskMutation({
                sourceListId: source.droppableId,
                taskId: parseInt(draggableId),
                destinationListId: source.droppableId,
                destinationIndex: destination!.index
            })
        }
    }, [moveTaskMutation, scheduleTask])

    const showList = useCallback(
        (list: TaskListType) => navigate(list === TASK_LIST_ID.CLOSED ? '/closed' : list === TASK_LIST_ID.LATER ? '/later' : '/'),
        [navigate]
    )

    const initialized = !!taskList || isError
    const hasMore = taskListTasks.length < taskListTotalElements
    const loadMore = useCallback(
        () => loadMoreTasks({ type: taskListId, offset: taskListTasks.length }),
        [loadMoreTasks, taskListId, taskListTasks.length]
    )
    const listEnd = useLoadMore({ hasMore, loading: loadingMore, failed: loadMoreFailed, loadMore })
    return (
        <>
            <AddNewTask onAddNewTask={onAddNewTask}/>
            <TasksSubtitle
                showNumberOfTasks={initialized}
                numberOfTasks={taskListTotalElements}
                taskListId={taskListId}
                onShowList={showList}
            />
            {initialized ? <DragDropContext
                onDragStart={() => setDragging(taskListId === TASK_LIST_ID.INBOX)}
                onDragEnd={updateTaskPositionIndex}
                autoScrollerOptions={{ disabled: dayStripHover.nearStrip }}
            >
                {taskList && taskListTotalElements === 0 && <NoTasksImage/>}
                {taskListTasks.length > 0 &&
                    <OverDayProvider value={dayStripHover.day !== null}>
                    <DroppableTaskListWithHeader
                        droppableId={taskListId}
                        isDraggable
                        tasks={taskListTasks}
                        onSaveTask={updateTask}
                        onTaskClose={closeOrReopenTask}
                        onTaskDelete={deleteTask}
                        onTaskMove={taskListId === TASK_LIST_ID.CLOSED ? undefined : moveToOtherList}
                        moveLabel={t(taskListId === TASK_LIST_ID.LATER ? 'task.backToTasks' : 'task.later')}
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
