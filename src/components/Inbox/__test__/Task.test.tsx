import * as React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import Task from '../Task'
import { DraggableChildrenFn } from '@hello-pangea/dnd'
import { DateTime } from 'luxon'
import { clearUnsavedTexts, reloadUnsavedTexts, taskKey } from '../../../redux/unsaved'

vi.mock('../../../i18n', async importOriginal => ({ ...await importOriginal<object>(), t: (key: string) => key }))

const noop: DraggableChildrenFn = () => null

// The way the app stores due dates
const endOfLocalDay = (isoDate: string) => DateTime.fromISO(isoDate).endOf('day').toUTC().toISO()!

const saving = (...results: boolean[]) => {
    const saveTask = vi.fn().mockResolvedValue(true)
    results.forEach(it => saveTask.mockResolvedValueOnce(it))
    return saveTask
}

const task = (saveTask = saving(), dueDate: string | null = null) => (
    <Task
        id="0b4a7c1e-5f2d-4e6a-9c3b-382000000382"
        name="Athens and Thessaloniki: check activities on https://www.tripadvisor.com"
        description="If it wasn't split yet, remind the creator to do it."
        dueDate={dueDate}
        closed={false}
        isDraggable={false}
        draggableId="0b4a7c1e-5f2d-4e6a-9c3b-382000000382"
        index={0}
        saveTask={saveTask}
        onTaskClose={vi.fn()}
        onTaskDelete={vi.fn()}
    >
        {noop}
    </Task>
)

describe('Task', () => {
    // A closed card sends the unsaved text in a moment, which must not reach the next test
    afterEach(async () => {
        await act(() => new Promise(resolve => setTimeout(resolve)))
        clearUnsavedTexts()
    })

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

    it('names the check mark and the name field for screen readers', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        expect(screen.getByRole('button', { name: 'task.close' })).toBeInTheDocument()
        expect(screen.getByRole('textbox', { name: 'task.name' })).toBeInTheDocument()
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

    it('saves the note typed a moment ago and closes task form on Cmd+Enter or Ctrl+Enter, but not on Enter', async () => {
        for (const modifier of [{ metaKey: true }, { ctrlKey: true }]) {
            const saveTask = saving()
            const { unmount } = render(task(saveTask))
            fireEvent.click(screen.getByTestId('description-icon'))
            const note = screen.getByPlaceholderText('task.description')
            note.focus()
            fireEvent.change(note, { target: { value: 'Book the ferry' } })
            fireEvent.keyDown(note, { key: 'Enter' })
            expect(screen.queryByTestId('task-form')).toBeInTheDocument()
            fireEvent.keyDown(note, { key: 'Enter', ...modifier })
            expect(screen.queryByTestId('task-form')).not.toBeInTheDocument()
            await waitFor(() => expect(saveTask).toHaveBeenCalledWith('0b4a7c1e-5f2d-4e6a-9c3b-382000000382', { description: 'Book the ferry' }))
            unmount()
        }
    })

    it('does not close task form on Cmd+Enter outside of it', () => {
        render(task())
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.keyDown(document.body, { key: 'Enter', metaKey: true })
        expect(screen.queryByTestId('task-form')).toBeInTheDocument()
    })

    it('does not save the name if it was not changed', () => {
        const saveTask = saving()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.blur(screen.getByTestId('input-text'))
        expect(saveTask).not.toHaveBeenCalled()
    })

    it('saves the changed name once when Enter is pressed', () => {
        const saveTask = saving()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        const input = screen.getByTestId('input-text')
        input.focus()
        fireEvent.change(input, { target: { value: 'Athens' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.blur(input)
        expect(saveTask).toHaveBeenCalledTimes(1)
        expect(saveTask).toHaveBeenCalledWith('0b4a7c1e-5f2d-4e6a-9c3b-382000000382', { name: 'Athens' })
    })

    it('reverts the changed name when Escape is pressed', () => {
        const saveTask = saving()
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
        const saveTask = saving()
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        fireEvent.change(screen.getByTestId('input-date'), { target: { value: '2027-02-15' } })
        expect(saveTask).toHaveBeenCalledTimes(1)
        expect(saveTask.mock.calls[0][1]).toMatchObject({ deleteDueDate: false })
        expect(DateTime.fromISO(saveTask.mock.calls[0][1].dueDate).toISODate()).toEqual('2027-02-15')
    })

    it('shows the up-to-date due date in the form when the task due date changes', () => {
        const { rerender } = render(task(saving(), endOfLocalDay('2027-01-02')))
        fireEvent.click(screen.getByTestId('description-icon'))
        rerender(task(saving(), endOfLocalDay('2027-03-10')))
        expect(screen.getByTestId('input-date')).toHaveValue('2027-03-10')
    })

    it('keeps the description that failed to save and sends it again when the card is closed', async () => {
        const saveTask = saving(false)
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        const description = screen.getByPlaceholderText('task.description')
        fireEvent.change(description, { target: { value: 'A long and important note' } })
        fireEvent.blur(description)
        expect(saveTask).toHaveBeenCalledTimes(1)
        await act(() => new Promise(resolve => setTimeout(resolve)))

        expect(screen.getByPlaceholderText('task.description')).toHaveValue('A long and important note')
        fireEvent.keyDown(document, { key: 'Escape' })
        await waitFor(() => expect(saveTask).toHaveBeenCalledTimes(2))
        expect(saveTask).toHaveBeenLastCalledWith('0b4a7c1e-5f2d-4e6a-9c3b-382000000382', { description: 'A long and important note' })
    })

    it('opens the card again with the name that failed to save', async () => {
        const saveTask = saving(false, false)
        render(task(saveTask))
        fireEvent.click(screen.getByTestId('description-icon'))
        const input = screen.getByTestId('input-text')
        input.focus()
        fireEvent.change(input, { target: { value: 'Athens' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.blur(input)
        // Closed before the back end answered
        fireEvent.keyDown(document, { key: 'Escape' })
        await act(() => new Promise(resolve => setTimeout(resolve)))

        expect(screen.getByTestId('input-text')).toHaveValue('Athens')
    })

    it('shows and sends again the text that was not saved before the page was reloaded', async () => {
        localStorage.setItem('milestone.unsaved.v1', JSON.stringify({ [taskKey('0b4a7c1e-5f2d-4e6a-9c3b-382000000382', 'description')]: 'Typed before the session ended' }))
        reloadUnsavedTexts()
        const saveTask = saving()
        render(task(saveTask))

        expect(screen.getByText('Typed before the session ended')).toBeInTheDocument()
        expect(saveTask).toHaveBeenCalledWith('0b4a7c1e-5f2d-4e6a-9c3b-382000000382', { description: 'Typed before the session ended' })
        await waitFor(() => expect(localStorage.getItem('milestone.unsaved.v1')).toBeNull())
    })
})
