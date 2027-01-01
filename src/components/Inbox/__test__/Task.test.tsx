import * as React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import Task from '../Task'
import { DraggableChildrenFn } from '@hello-pangea/dnd'
import { DateTime } from 'luxon'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (str: string) => str
    })
}))

const noop: DraggableChildrenFn = () => null

// The way the app stores due dates
const endOfLocalDay = (isoDate: string) => DateTime.fromISO(isoDate).endOf('day').toUTC().toISO()!

const task = (saveTask = vi.fn(), dueDate: string | null = null) => (
    <Task
        id={382}
        name="Athens and Thessaloniki: check activities on https://www.tripadvisor.com"
        description="If it wasn't split yet, remind the creator to do it."
        dueDate={dueDate}
        closed={false}
        isDraggable={false}
        draggableId="382"
        index={0}
        saveTask={saveTask}
        onTaskClose={vi.fn()}
        onTaskDelete={vi.fn()}
    >
        {noop}
    </Task>
)

describe('Task', () => {
    it('opens task form when the calendar icon is clicked', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('does not open task form when the check mark icon is clicked', () => {
        render(task())
        fireEvent.click(screen.getByTestId('check-mark-icon'))
        expect(screen.queryByTestId('task-form')).not.toBeInTheDocument()
    })

    it('does not open task form when the anchor (link) is clicked', () => {
        render(task())
        fireEvent.click(screen.getByRole('link', { name: 'tripadvisor.com' }))
        expect(screen.queryByTestId('task-form')).not.toBeInTheDocument()
    })

    it('does not close task form when an element on the form is clicked', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.click(screen.getByTestId('input-text'))
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('closes task form when the user clicks outside of the task', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.pointerDown(document.body)
        fireEvent.pointerUp(document.body)
        fireEvent.click(document.body)
        expect(screen.queryByTestId('task-form')).not.toBeInTheDocument()
    })

    it('does not close task form when a click inside the task ends outside of it', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.pointerDown(screen.getByTestId('task-form'))
        fireEvent.pointerUp(document.body)
        fireEvent.click(document.body)
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('does not close task form when the task header is clicked', () => {
        const { container } = render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.click(container.querySelector('.task-header')!)
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('does not repeat the description under the title of the open task, since it is edited below', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        expect(screen.queryByTestId('description-icon')).not.toBeInTheDocument()
    })

    it('closes task form when Escape is pressed anywhere', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.keyDown(document.body, { key: 'Escape' })
        expect(screen.queryByTestId('task-form')).not.toBeInTheDocument()
    })

    it('does not save the name if it was not changed', () => {
        const saveTask = vi.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.blur(screen.getByTestId('input-text'))
        expect(saveTask).not.toHaveBeenCalled()
    })

    it('saves the changed name once when Enter is pressed', () => {
        const saveTask = vi.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        const input = screen.getByTestId('input-text')
        input.focus()
        fireEvent.change(input, { target: { value: 'Athens' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.blur(input)
        expect(saveTask).toHaveBeenCalledTimes(1)
        expect(saveTask).toHaveBeenCalledWith(382, { name: 'Athens' })
    })

    it('reverts the changed name when Escape is pressed', () => {
        const saveTask = vi.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        const input = screen.getByTestId('input-text')
        input.focus()
        fireEvent.change(input, { target: { value: 'Athens' } })
        fireEvent.keyDown(input, { key: 'Escape' })
        expect(saveTask).not.toHaveBeenCalled()
        expect(input).toHaveValue('Athens and Thessaloniki: check activities on https://www.tripadvisor.com')
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('saves the due date as soon as it is picked', () => {
        const saveTask = vi.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.change(screen.getByTestId('input-date'), { target: { value: '2027-02-15' } })
        expect(saveTask).toHaveBeenCalledTimes(1)
        expect(saveTask.mock.calls[0][1]).toMatchObject({ deleteDueDate: false })
        expect(DateTime.fromISO(saveTask.mock.calls[0][1].dueDate).toISODate()).toEqual('2027-02-15')
    })

    it('shows the up-to-date due date in the form when the task due date changes', () => {
        const { rerender } = render(task(vi.fn(), endOfLocalDay('2027-01-02')))
        fireEvent.click(screen.getByTestId('description-icon'))
        rerender(task(vi.fn(), endOfLocalDay('2027-03-10')))
        expect(screen.getByTestId('input-date')).toHaveValue('2027-03-10')
    })
})
