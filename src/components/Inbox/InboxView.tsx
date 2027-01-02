import React, { FC, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useRoute } from 'wouter'
import DroppableTaskListWithHeader from '../Schedule/DroppableTaskListWithHeader'
import AddNewTask from './AddNewTask'
import { extractDueDate } from '../../utils/extractDueDate'
import TaskListSkeleton from '../common/TaskListSkeleton'
import TasksSubtitle from '../common/TasksSubtitle'
import { DragDropContext, OnDragEndResponder } from '@hello-pangea/dnd'
import { userReallyChangedOrder } from '../../utils/dragAndDropUtils'
import { TASK_LIST_ID, TASK_LIST_PATHS, TaskListType, UpdateTaskRequest } from '../../models/appModel'
import NoTasksImage from '../common/NoTasksImage'
import { t, formatDueDate } from '../../i18n'
import { useUndoToast } from '../common/UndoToast'
import { DateTime } from 'luxon'
import { DayStrip, OverDayProvider, useDayStripHover } from './DayStrip'
import { useLoadMore } from '../common/useLoadMore'
import { DEFAULT_LIMIT } from '../../config'
import { useTaskList, useTasks, useTasksPulled } from '../../sync/TasksContext'

const InboxView: FC = () => {
    const showUndoToast = useUndoToast()
    const [, navigate] = useLocation()
    const [closed] = useRoute('/closed')
    const [later] = useRoute('/later')
    const taskListId = closed ? TASK_LIST_ID.CLOSED : later ? TASK_LIST_ID.LATER : TASK_LIST_ID.INBOX
    const tasks = useTasks()
    const pulled = useTasksPulled()
    const allTasks = useTaskList(taskListId)

    // All the tasks are on the device, but a long list (e.g. the closed tasks) is rendered a part at a time
    const [shown, setShown] = useState({ list: taskListId, count: DEFAULT_LIMIT })
    const visibleCount = shown.list === taskListId ? shown.count : DEFAULT_LIMIT
    const taskListTasks = allTasks.length > visibleCount ? allTasks.slice(0, visibleCount) : allTasks

    const onAddNewTask = useCallback((text: string) => {
        const { name, dueDate } = extractDueDate(text)
        // The new task is open, so it shows among the open tasks
        navigate('/')
        return tasks.create(name, dueDate?.toISO() ?? null)
    }, [navigate, tasks])

    const closeOrReopenTask = useCallback((id: string) => {
        if (taskListId !== TASK_LIST_ID.CLOSED) {
            tasks.close(id)
            showUndoToast(t('taskCompleted'), () => tasks.reopen(id))
        } else {
            tasks.reopen(id)
        }
    }, [taskListId, tasks, showUndoToast])

    const deleteTask = useCallback((id: string) => {
        tasks.delete(id)
    }, [tasks])

    // Read through a ref, so a change of the list does not make a new handler and render every task again
    const allTasksNow = useRef(allTasks)
    useLayoutEffect(() => {
        allTasksNow.current = allTasks
    })

    // Between the inbox and the later tasks, the task goes on top of the other list and comes back to its place on undo
    const moveToOtherList = useCallback((id: string) => {
        const from = taskListId
        const to = from === TASK_LIST_ID.INBOX ? TASK_LIST_ID.LATER : TASK_LIST_ID.INBOX
        const index = allTasksNow.current.findIndex(it => it.id === id)
        tasks.moveTo(id, to)
        showUndoToast(t(to === TASK_LIST_ID.LATER ? 'movedToLater' : 'movedToTasks'), () => tasks.moveTo(id, from, Math.max(index, 0)))
    }, [taskListId, tasks, showUndoToast])

    const updateTask = useCallback((id: string, request: UpdateTaskRequest) => tasks.update(id, request), [tasks])

    const [dragging, setDragging] = useState(false)
    const dayStripHover = useDayStripHover(dragging)
    const hoveredDay = useRef<string | null>(null)
    useLayoutEffect(() => {
        hoveredDay.current = dayStripHover.day
    })

    const scheduleTask = useCallback((id: string, day: string) => {
        const task = allTasks.find(it => it.id === id)
        const previousDueDate = task?.dueDate ?? null
        const dueDate = DateTime.fromISO(day).endOf('day')
        if (previousDueDate && DateTime.fromISO(previousDueDate).hasSame(dueDate, 'day')) return
        tasks.update(id, { dueDate: dueDate.toUTC().toISO() })
        showUndoToast(t('scheduledFor', { date: formatDueDate(day) }), () => tasks.update(
            id,
            previousDueDate ? { dueDate: previousDueDate } : { deleteDueDate: true }
        ))
    }, [allTasks, tasks, showUndoToast])

    const updateTaskPositionIndex: OnDragEndResponder = useCallback((result) => {
        const { draggableId, source, destination } = result
        setDragging(false)
        if (hoveredDay.current) {
            scheduleTask(draggableId, hoveredDay.current)
        } else if (userReallyChangedOrder(source, destination)) {
            tasks.moveTo(draggableId, taskListId, destination!.index)
        }
    }, [tasks, taskListId, scheduleTask])

    const showList = useCallback(
        (list: TaskListType) => navigate(TASK_LIST_PATHS[list]),
        [navigate]
    )

    const hasMore = taskListTasks.length < allTasks.length
    const showMore = useCallback(() => setShown({ list: taskListId, count: visibleCount + DEFAULT_LIMIT }), [taskListId, visibleCount])
    const listEnd = useLoadMore({ hasMore, shown: taskListTasks.length, showMore })
    return (
        <>
            <AddNewTask onAddNewTask={onAddNewTask}/>
            <TasksSubtitle
                showNumberOfTasks={pulled}
                numberOfTasks={allTasks.length}
                taskListId={taskListId}
                onShowList={showList}
            />
            {pulled || allTasks.length > 0 ? <DragDropContext
                onDragStart={() => setDragging(taskListId === TASK_LIST_ID.INBOX)}
                onDragEnd={updateTaskPositionIndex}
                autoScrollerOptions={{ disabled: !dayStripHover.autoScroll }}
            >
                {allTasks.length === 0 && <NoTasksImage/>}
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
                {/* Not an anchor of the scroll: the browser would keep it in view as the next part is shown above, which shows more again and again */}
                {hasMore && <div ref={listEnd} style={{ overflowAnchor: 'none' }}>
                    <button type="button" className="btn btn-outline-secondary w-100" onClick={showMore}>{t('showMore')}</button>
                </div>}
                <DayStrip visible={dragging} activeDay={dayStripHover.day} scrollDown={dayStripHover.scrollDown}/>
            </DragDropContext> : <TaskListSkeleton/>}
        </>
    )
}

export default InboxView
