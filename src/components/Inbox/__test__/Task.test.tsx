import '@testing-library/jest-dom'
import * as React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import Task from '../Task'
import { DraggableChildrenFn } from '@hello-pangea/dnd'

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (str: string) => str
    })
}))

const noop: DraggableChildrenFn = () => null

const task = (saveTask = jest.fn(), dueDate: string | null = null) => (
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
        onTaskClose={jest.fn()}
        onTaskDelete={jest.fn()}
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
        fireEvent.click(screen.getByRole('link', { name: 'https://www.tripadvisor.com' }))
        expect(screen.queryByTestId('task-form')).not.toBeInTheDocument()
    })

    it('does not close task form when an element on the form is clicked', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.click(screen.getByTestId('input-text'))
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('does not save the name if it was not changed', () => {
        const saveTask = jest.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.blur(screen.getByTestId('input-text'))
        expect(saveTask).not.toHaveBeenCalled()
    })

    it('saves the changed name once when Enter is pressed', () => {
        const saveTask = jest.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        const input = screen.getByTestId('input-text')
        input.focus()
        fireEvent.change(input, { target: { value: 'Athens' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.blur(input)
        expect(saveTask).toHaveBeenCalledTimes(1)
        expect(saveTask).toHaveBeenCalledWith(382, { name: 'Athens', dueDate: null })
    })

    it('reverts the changed name when Escape is pressed', () => {
        const saveTask = jest.fn()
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
        const saveTask = jest.fn()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.change(screen.getByTestId('input-date'), { target: { value: '2027-02-15' } })
        expect(saveTask).toHaveBeenCalledTimes(1)
        expect(saveTask.mock.calls[0][1]).toMatchObject({ deleteDueDate: false })
        expect(saveTask.mock.calls[0][1].dueDate.toLocal().toISODate()).toEqual('2027-02-15')
    })

    it('shows the up-to-date due date in the form when the task due date changes', () => {
        const { rerender } = render(task(jest.fn(), '2027-01-02T12:00:00Z'))
        fireEvent.click(screen.getByTestId('description-icon'))
        rerender(task(jest.fn(), '2027-03-10T12:00:00Z'))
        expect(screen.getByTestId('input-date')).toHaveValue('2027-03-10')
    })
})
