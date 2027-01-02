import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass'
import { faCircleXmark } from '@fortawesome/free-solid-svg-icons/faCircleXmark'
import React, { FC, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { DEFAULT_LIMIT } from '../../config'
import { TASK_LIST_ID, TaskListType, UpdateTaskRequest } from '../../models/appModel'
import { HighlightContext } from '../../search/Highlight'
import { searchWords } from '../../search/search'
import { LocalTask } from '../../sync/changes'
import { useSearch, useTaskList, useTasks, useTasksPulled } from '../../sync/TasksContext'
import Task from '../Inbox/Task'
import Icon from '../Icon'
import TaskListSkeleton from '../common/TaskListSkeleton'
import { useUndoToast } from '../common/UndoToast'

import './SearchView.css'

export const SEARCH_INPUT_ID = 'search-input'

// The state of the search opened in the app rather than by a link, so closing it goes back to where it was opened
export const SEARCH_OPENED_IN_APP = { openedInApp: true }

const LIST_TITLES: Record<TaskListType, string> = {
    [TASK_LIST_ID.INBOX]: 'allTasks',
    [TASK_LIST_ID.LATER]: 'laterTasks',
    [TASK_LIST_ID.CLOSED]: 'showClosedTasks'
}

const noop = () => null

interface ResultGroupProps {
    list: TaskListType
    tasks: LocalTask[]
}

const ResultGroup: FC<ResultGroupProps> = ({ list, tasks: found }) => {
    const { t } = useTranslation()
    const tasks = useTasks()
    const showUndoToast = useUndoToast()
    const all = useTaskList(list)
    // The closed tasks can be many, so a long group is shown a part at a time
    const [count, setCount] = useState(DEFAULT_LIMIT)
    const shown = found.length > count ? found.slice(0, count) : found

    const closeOrReopen = useCallback((id: string) => {
        if (list === TASK_LIST_ID.CLOSED) {
            tasks.reopen(id)
        } else {
            tasks.close(id)
            showUndoToast(t('taskCompleted'), () => tasks.reopen(id))
        }
    }, [list, tasks, showUndoToast, t])

    // As in the list, the task comes back to its place on undo
    const move = useCallback((id: string) => {
        const to = list === TASK_LIST_ID.INBOX ? TASK_LIST_ID.LATER : TASK_LIST_ID.INBOX
        const index = all.findIndex(it => it.id === id)
        tasks.moveTo(id, to)
        showUndoToast(t(to === TASK_LIST_ID.LATER ? 'movedToLater' : 'movedToTasks'), () => tasks.moveTo(id, list, Math.max(index, 0)))
    }, [list, all, tasks, showUndoToast, t])

    const deleteTask = useCallback((id: string) => tasks.delete(id), [tasks])
    const update = useCallback((id: string, request: UpdateTaskRequest) => tasks.update(id, request), [tasks])

    return (
        <section className="search-group" data-testid={`search-group-${list}`}>
            <h2 className="section-title">
                <span className="section-title-label">{t(LIST_TITLES[list])} · {found.length}</span>
            </h2>
            {shown.map((task, index) =>
                <Task
                    key={task.id}
                    draggableId={task.id}
                    isDraggable={false}
                    index={index}
                    id={task.id}
                    name={task.name}
                    description={task.description}
                    dueDate={task.dueDate}
                    closed={list === TASK_LIST_ID.CLOSED}
                    saveTask={update}
                    onTaskClose={closeOrReopen}
                    onTaskDelete={deleteTask}
                    onTaskMove={list === TASK_LIST_ID.CLOSED ? undefined : move}
                    moveLabel={t(list === TASK_LIST_ID.LATER ? 'task.backToTasks' : 'task.later')}
                >
                    {noop}
                </Task>
            )}
            {found.length > shown.length &&
                <button type="button" className="btn btn-outline-secondary w-100" onClick={() => setCount(count + DEFAULT_LIMIT)}>
                    {t('showMore')}
                </button>}
        </section>
    )
}

/** Finds any task on the device as the user types: the open ones, the later ones and the closed ones */
const SearchView: FC = () => {
    const { t } = useTranslation()
    const navigate = useNavigate()
    const location = useLocation()
    const [params, setParams] = useSearchParams()
    const [query, setQuery] = useState(() => params.get('q') ?? '')
    // Typing stays instant with many tasks, the results catch up
    const deferredQuery = useDeferredValue(query)
    const results = useSearch(deferredQuery)
    const words = useMemo(() => searchWords(deferredQuery), [deferredQuery])
    const pulled = useTasksPulled()
    const input = useRef<HTMLInputElement>(null)

    const changeQuery = useCallback((value: string) => {
        setQuery(value)
        // In the address, so the back button and a reload keep it, but not a step of the history per letter
        setParams(value ? { q: value } : {}, { replace: true, state: location.state })
    }, [setParams, location.state])

    const close = useCallback(() => {
        if (location.state?.openedInApp) navigate(-1)
        else navigate('/')
    }, [location.state, navigate])

    // Like in the search fields of the system, Escape clears the query first and closes the search then, wherever
    // the focus is. The window hears it last, so an Escape that closed an open card or the menu does nothing more
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
            event.preventDefault()
            if (query) {
                changeQuery('')
                input.current?.focus()
            } else {
                close()
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [query, changeQuery, close])

    return (
        <>
            <div className="search-field mt-2">
                <Icon icon={faMagnifyingGlass}/>
                <input
                    id={SEARCH_INPUT_ID}
                    className="form-control task-input"
                    type="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    placeholder={t('search.placeholder')}
                    aria-label={t('search.title')}
                    value={query}
                    onChange={e => changeQuery(e.target.value)}
                    ref={input}
                    autoFocus
                />
                {query && <button
                    type="button"
                    className="search-clear"
                    aria-label={t('search.clear')}
                    onClick={() => {
                        changeQuery('')
                        input.current?.focus()
                    }}
                >
                    <Icon icon={faCircleXmark}/>
                </button>}
            </div>
            {!pulled && results.length === 0
                ? words.length > 0 && <TaskListSkeleton/>
                : <HighlightContext.Provider value={words}>
                    {words.length === 0 && <p className="search-hint text-secondary">{t('search.hint')}</p>}
                    {words.length > 0 && results.length === 0 && <p className="search-hint text-secondary">{t('search.nothingFound')}</p>}
                    {results.map(({ list, tasks }) => <ResultGroup key={list} list={list} tasks={tasks}/>)}
                </HighlightContext.Provider>}
        </>
    )
}

export default SearchView
