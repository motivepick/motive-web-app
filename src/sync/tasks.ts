import { TASK_LIST_ID, TaskListType, UpdateTaskRequest } from '../models/appModel'
import { inListOrder, inScheduleOrder, isScheduled, LocalTask, TaskChange } from './changes'
import { LocalTasks } from './localTasks'
import { keyAt } from './orderKeys'

type Listener = () => void

const saveFailedListeners = new Set<Listener>()

// Lets the UI tell the user that a change was not saved or the back end did not take it
export const onSaveFailed = (listener: Listener): Listener => {
    saveFailedListeners.add(listener)
    return () => saveFailedListeners.delete(listener)
}

export const notifySaveFailed = () => saveFailedListeners.forEach(it => it())

export const taskList = (tasks: LocalTask[], list: TaskListType): LocalTask[] => tasks.filter(it => it.list === list).sort(inListOrder)

export const schedule = (tasks: LocalTask[]): LocalTask[] => tasks.filter(isScheduled).sort(inScheduleOrder)

const toChange = (request: UpdateTaskRequest): TaskChange => ({
    ...request.name !== undefined && { name: request.name },
    ...request.description !== undefined && { description: request.description ?? '' },
    ...request.deleteDueDate ? { dueDate: null } : request.dueDate && { dueDate: request.dueDate }
})

/**
 * What the user does with the tasks. A change shows at once and is saved on the device, the sync sends it to the back
 * end later. Each action resolves to whether the change was saved on the device.
 */
export class Tasks {
    constructor(readonly local: LocalTasks, private readonly onChange: () => void = () => undefined) {
    }

    create(name: string, dueDate: string | null): Promise<boolean> {
        return this.make({ name, ...dueDate && { dueDate } })
    }

    update(id: string, request: UpdateTaskRequest): Promise<boolean> {
        return this.make(toChange(request), id)
    }

    close(id: string): Promise<boolean> {
        return this.make({ list: TASK_LIST_ID.CLOSED }, id)
    }

    reopen(id: string): Promise<boolean> {
        return this.make({ list: TASK_LIST_ID.INBOX }, id)
    }

    delete(id: string): Promise<boolean> {
        return this.make({ deleted: true }, id)
    }

    /** To the index among the other tasks of the list, the task may be in another list now, e.g. on undo */
    moveTo(id: string, list: TaskListType, index?: number): Promise<boolean> {
        const task = this.local.all().find(it => it.id === id)
        if (!task) return Promise.resolve(false)
        if (index === undefined) return task.list === list ? Promise.resolve(true) : this.make({ list }, id)
        const others = taskList(this.local.all(), list).filter(it => it.id !== id)
        const orderKey = keyAt(others.map(it => it.orderKey), index)
        return this.make({ ...task.list !== list && { list }, ...orderKey !== null && { orderKey } }, id)
    }

    /**
     * Puts the task among the scheduled ones. The other tasks are the ones it is dropped among, in the shown order, and
     * the due date is the new one if the task is moved to another day.
     */
    reschedule(id: string, others: LocalTask[], index: number, dueDate: string | null): Promise<boolean> {
        const scheduleOrderKey = keyAt(others.filter(it => it.id !== id).map(it => it.scheduleOrderKey), index)
        return this.make({ ...dueDate && { dueDate }, ...scheduleOrderKey !== null && { scheduleOrderKey } }, id)
    }

    private async make(change: TaskChange, id?: string): Promise<boolean> {
        const saved = await this.local.make(change, id)
        if (saved) this.onChange()
        else notifySaveFailed()
        return saved
    }
}
