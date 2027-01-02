import '../../base.css'
import '../../index.css'
import * as React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { DragDropContext } from '@hello-pangea/dnd'
import { Provider } from 'react-redux'
import { ITask } from '../../models/appModel'
import { store } from '../../redux/store'
import Task from '../Inbox/Task'
import TaskInputWithSuggestion from '../Inbox/TaskInputWithSuggestion'
import DroppableTaskListWithHeader from '../Schedule/DroppableTaskListWithHeader'
import TaskListSkeleton from '../common/TaskListSkeleton'

vi.mock('../../i18n', async importOriginal => ({ ...await importOriginal<object>(), t: (key: string) => key }))

const ONE_LINE_CARD_HEIGHT = 54

const task = (id: number, overrides: Partial<ITask> = {}): ITask =>
    ({ id: `${id}`, name: 'Buy milk', description: null, dueDate: null, closed: false, ...overrides })

const Card = ({ task }: { task: ITask }) =>
    <Task
        {...task}
        isDraggable={false}
        draggableId={task.id}
        index={0}
        saveTask={vi.fn()}
        onTaskClose={vi.fn()}
        onTaskDelete={vi.fn()}
    >
        {() => null}
    </Task>

const Day = ({ header, tasks }: { header: string, tasks: ITask[] }) =>
    <DroppableTaskListWithHeader
        droppableId={header}
        header={header}
        tasks={tasks}
        onSaveTask={vi.fn()}
        onTaskClose={vi.fn()}
        onTaskDelete={vi.fn()}
        onAddTask={vi.fn()}
    />

const heights = (selector: string) =>
    [...document.querySelectorAll<HTMLElement>(selector)].map(it => it.getBoundingClientRect().height)

// The heights depend on each other through the --ms-task-* sizes in index.css, the test keeps them in line
describe('Task card heights', () => {
    beforeEach(() => {
        // The app always sets a theme, the drop zone border (and so the layout of a day) depends on it
        document.documentElement.dataset.theme = 'light'
        document.body.style.width = '720px'
    })

    it('makes cards with a due date or a note as tall as a one line card', () => {
        render(<>
            <Card task={task(1)}/>
            <Card task={task(2, { dueDate: '2027-01-05T21:59:59Z' })}/>
            <Card task={task(3, { description: 'Two liters' })}/>
            <Card task={task(4, { dueDate: '2027-01-05T21:59:59Z', description: 'Two liters' })}/>
        </>)
        expect(heights('.task')).toEqual(Array(4).fill(ONE_LINE_CARD_HEIGHT))
    })

    it('makes skeleton cards as tall as the cards they stand for', () => {
        render(<TaskListSkeleton/>)
        expect(heights('.task')).toEqual(Array(5).fill(ONE_LINE_CARD_HEIGHT))
    })

    it('makes the new task inputs as tall as a card', () => {
        render(<Provider store={store}>
            <TaskInputWithSuggestion placeholder="new.task" onSubmit={vi.fn()}/>
            <DragDropContext onDragEnd={vi.fn()}><Day header="Today" tasks={[]}/></DragDropContext>
        </Provider>)
        fireEvent.click(screen.getByRole('button', { name: 'addTask' }))
        expect(heights('.task-input')).toEqual([ONE_LINE_CARD_HEIGHT, ONE_LINE_CARD_HEIGHT])
    })

    it('grows the new task input with the text and shrinks it back once the task is added', async () => {
        render(<Provider store={store}>
            <TaskInputWithSuggestion placeholder="new.task" onSubmit={() => Promise.resolve(true)}/>
        </Provider>)
        const input = screen.getByPlaceholderText('new.task')
        fireEvent.input(input, { target: { value: 'A long thought that I want to read once more before I add it '.repeat(4) } })
        const [grown] = heights('.task-input')
        expect(grown).toBeGreaterThan(ONE_LINE_CARD_HEIGHT)
        expect(input.scrollHeight).toBe(input.clientHeight)

        fireEvent.keyDown(input, { key: 'Enter' })
        expect(heights('.task-input')).toEqual([ONE_LINE_CARD_HEIGHT])
    })

    it('makes an empty day as tall as a day with one task', () => {
        render(<DragDropContext onDragEnd={vi.fn()}>
            <Day header="Today" tasks={[]}/>
            <Day header="Tomorrow" tasks={[task(1, { dueDate: '2027-01-05T21:59:59Z' })]}/>
        </DragDropContext>)
        const [empty, withTask] = heights('.task-list-container')
        expect(empty).toBe(withTask)
    })

    it('keeps the height of an empty day when its new task input opens', () => {
        render(<DragDropContext onDragEnd={vi.fn()}>
            <Day header="Today" tasks={[]}/>
            <Day header="Tomorrow" tasks={[]}/>
        </DragDropContext>)
        fireEvent.click(screen.getAllByRole('button', { name: 'addTask' })[0])
        const [withInput, empty] = heights('.task-list-container')
        expect(withInput).toBe(empty)
        expect(heights('.task-list-container .task-input')).toEqual([ONE_LINE_CARD_HEIGHT])
    })
})
