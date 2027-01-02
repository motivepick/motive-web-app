import * as React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createStore } from '../../../redux/store'
import { clearUnsavedTexts, reloadUnsavedTexts } from '../../../redux/unsaved'
import AddNewTask from '../AddNewTask'

vi.mock('../../../i18n', async importOriginal => ({ ...await importOriginal<object>(), t: (key: string) => key }))

const addNewTask = (onAddNewTask: (name: string) => Promise<boolean>) => render(
    <Provider store={createStore()}>
        <AddNewTask onAddNewTask={onAddNewTask}/>
    </Provider>
)

const type = (input: HTMLElement, value: string) => {
    fireEvent.input(input, { target: { value } })
}

afterEach(() => clearUnsavedTexts())

test('the input is cleared at once and gets the text back if the task is not saved', async () => {
    let answer: (saved: boolean) => void = () => null
    addNewTask(() => new Promise(resolve => answer = resolve))
    const input = screen.getByPlaceholderText('new.task')
    type(input, 'A long and important task')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveValue('')

    type(input, 'The next one')
    await act(async () => answer(false))

    expect(input).toHaveValue('A long and important task The next one')
})

test('the text is forgotten once the task is saved', async () => {
    addNewTask(() => Promise.resolve(true))
    const input = screen.getByPlaceholderText('new.task')
    type(input, 'Buy milk')
    fireEvent.keyDown(input, { key: 'Enter' })
    await act(() => Promise.resolve())

    expect(localStorage.getItem('milestone.unsaved.v1')).toBeNull()
})

test('the text being typed or sent comes back after a reload', () => {
    addNewTask(() => new Promise(() => null))
    const input = screen.getByPlaceholderText('new.task')
    type(input, 'Sent')
    fireEvent.keyDown(input, { key: 'Enter' })
    type(input, 'typed')

    reloadUnsavedTexts()
    addNewTask(() => new Promise(() => null))

    expect(screen.getAllByPlaceholderText('new.task')[1]).toHaveValue('Sent typed')
})

test('a pasted line break becomes a space, a task name is one line', () => {
    addNewTask(() => new Promise(() => null))
    const input = screen.getByPlaceholderText('new.task')
    type(input, 'Call the bank\nabout the card')

    expect(input).toHaveValue('Call the bank about the card')
})
