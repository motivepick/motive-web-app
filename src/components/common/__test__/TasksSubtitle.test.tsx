import * as React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import TasksSubtitle from '../TasksSubtitle'
import { TASK_LIST_ID } from '../../../models/appModel'

vi.mock('../../../i18n', async importOriginal => ({ ...await importOriginal<object>(), t: (key: string) => key }))

describe('TasksSubtitle', () => {
    it('renders a button that shows closed tasks if task list ID is INBOX', () => {
        render(<TasksSubtitle numberOfTasks={1} taskListId={TASK_LIST_ID.INBOX} onShowList={vi.fn()}/>)
        expect(screen.queryByText('showClosedTasks')).toBeInTheDocument()
    })

    it('renders a number of tasks if "showNumberOfTasks" is not passed', () => {
        render(<TasksSubtitle numberOfTasks={1} taskListId={TASK_LIST_ID.INBOX} onShowList={vi.fn()}/>)
        expect(screen.queryByText('numberOfTasks')).toBeInTheDocument()
    })

    it('renders a number of tasks if "showNumberOfTasks" is "true"', () => {
        render(<TasksSubtitle numberOfTasks={1} taskListId={TASK_LIST_ID.INBOX} onShowList={vi.fn()} showNumberOfTasks={true}/>)
        expect(screen.queryByText('numberOfTasks')).toBeInTheDocument()
    })

    it('does not render a number of tasks if "showNumberOfTasks" is "false"', () => {
        render(<TasksSubtitle numberOfTasks={1} taskListId={TASK_LIST_ID.INBOX} onShowList={vi.fn()} showNumberOfTasks={false}/>)
        expect(screen.queryByText('numberOfTasks')).not.toBeInTheDocument()
    })

    it('offers the later and the closed tasks on the open tasks, and only the open tasks elsewhere', () => {
        const onShowList = vi.fn()
        const { rerender } = render(<TasksSubtitle numberOfTasks={1} taskListId={TASK_LIST_ID.INBOX} onShowList={onShowList}/>)
        fireEvent.click(screen.getByText('showLaterTasks'))
        expect(onShowList).toHaveBeenCalledWith(TASK_LIST_ID.LATER)

        rerender(<TasksSubtitle numberOfTasks={1} taskListId={TASK_LIST_ID.LATER} onShowList={onShowList}/>)
        expect(screen.queryByText('showLaterTasks')).not.toBeInTheDocument()
        fireEvent.click(screen.getByText('showOpenTasks'))
        expect(onShowList).toHaveBeenLastCalledWith(TASK_LIST_ID.INBOX)
    })
})
