import { faTrashCan } from '@fortawesome/free-regular-svg-icons/faTrashCan'
import Icon from '../Icon'
import { DateTime } from 'luxon'
import React, { FC, MouseEvent, PropsWithChildren, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Draggable, DraggableProps, DraggableProvided, DraggableStateSnapshot } from '@hello-pangea/dnd'
import { t } from '../../i18n'
import { CheckMark } from '../common/task-header/check-mark'
import { Title } from '../common/task-header/title'
import { TASK_DESCRIPTION_LIMIT, TASK_NAME_LIMIT } from '../../config'
import { UpdateTaskRequest } from '../../models/appModel'
import { extractDueDate } from '../../utils/extractDueDate'
import { failedText, forgetUnsavedText, sendText as sendUnsavedText, subscribeToUnsavedTexts, taskKey, unsavedText } from '../../redux/unsaved'
import { TaskNameInput } from './TaskForm/TaskNameInput'
import { DescriptionInput } from './TaskForm/DescriptionInput'
import { DueDatePicker } from './TaskForm/DueDatePicker'

import './Task.css'
import { useDayDropStyle } from './DayStrip'
import TaskStatusBar from './TaskStatusBar'
import { HighlightContext } from '../../search/Highlight'
import { descriptionSnippet } from '../../search/search'

const CONTROL_CLASS_NAMES = ['complete-circle', 'incomplete-circle', 'task-form', 'task-name-input']

const DELETE_CONFIRMATION_TIMEOUT_MS = 3000

const CLOSE_WITHOUT_CLICK_DELAY_MS = 300

const DONE_SHORTCUT = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘Enter' : 'Ctrl+Enter'

const DeleteButton: FC<{ onDelete: () => void }> = ({ onDelete }) => {
    const [confirming, setConfirming] = useState(false)

    useEffect(() => {
        if (!confirming) return
        const timeout = setTimeout(() => setConfirming(false), DELETE_CONFIRMATION_TIMEOUT_MS)
        return () => clearTimeout(timeout)
    }, [confirming])

    return (
        <button
            type="button"
            className={`btn btn-sm ${confirming ? 'btn-danger' : 'btn-outline-danger'}`}
            onClick={() => confirming ? onDelete() : setConfirming(true)}
        >
            <Icon icon={faTrashCan}/> {t(confirming ? 'task.confirmDelete' : 'task.delete')}
        </button>
    )
}

interface TaskItemProps {
    detailsShown: boolean
    name: string
    description?: string | null
    dueDate: DateTime | null
    showDueDate: boolean
    closed: boolean
    handleTaskClick: (e: MouseEvent<HTMLElement>) => void
    handleTaskClose: () => Promise<void>
    hideDetails: () => void
    saveName: (name: string) => string
    saveDescription: (description: string) => void
    forceSaveDescription: (description: string) => void
    saveDate: (dueDate: DateTime | null) => void
    deleteTask: () => void
    moveTask?: () => void
    moveLabel?: string
}

const TaskItem: FC<TaskItemProps> = props => {
    const {
        name,
        description,
        dueDate,
        showDueDate,
        closed,
        detailsShown,
        handleTaskClick,
        handleTaskClose,
        hideDetails,
        saveName,
        saveDescription,
        forceSaveDescription,
        saveDate,
        deleteTask,
        moveTask,
        moveLabel
    } = props
    // In the search, the part of the note with the words found, if the name does not have them all
    const searchWords = useContext(HighlightContext)
    const summary = searchWords.length > 0 && description ? descriptionSnippet(name, description, searchWords) ?? description : description

    const card = useRef<HTMLDivElement>(null)

    // A click outside of the expanded card or Escape closes it. The card closes on click rather than on pointerdown, so
    // the list does not shift under the pointer in the middle of a click or a tap, e.g. when the user taps the next task.
    // A gesture outside that ends without a click (dragging another task) closes the card shortly after pointerup.
    useEffect(() => {
        if (!detailsShown) return
        let pressedOutside = false
        let fallback = 0
        const isOutside = (e: Event) => e.target instanceof Node && !card.current?.contains(e.target)
        const onPointerDown = (e: PointerEvent) => {
            pressedOutside = isOutside(e)
        }
        const onPointerUp = (e: PointerEvent) => {
            if (pressedOutside && isOutside(e)) fallback = window.setTimeout(hideDetails, CLOSE_WITHOUT_CLICK_DELAY_MS)
        }
        const onClick = (e: Event) => {
            window.clearTimeout(fallback)
            if (pressedOutside && isOutside(e)) hideDetails()
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                // Handled, so the page under the card, e.g. the search, does not close as well
                e.preventDefault()
                hideDetails()
            }
            // Like Done, e.g. right after typing the note. The fields save what is typed when the card closes
            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !isOutside(e)) {
                e.preventDefault()
                hideDetails()
            }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('pointerup', onPointerUp, true)
        document.addEventListener('click', onClick, true)
        document.addEventListener('keydown', onKeyDown)
        return () => {
            window.clearTimeout(fallback)
            document.removeEventListener('pointerdown', onPointerDown, true)
            document.removeEventListener('pointerup', onPointerUp, true)
            document.removeEventListener('click', onClick, true)
            document.removeEventListener('keydown', onKeyDown)
        }
    }, [detailsShown, hideDetails])

    return (
        <div className="task-container">
            <div ref={card} className={`task ${detailsShown ? 'task-expanded' : ''}`} onClick={handleTaskClick}>
                <div className="task-header">
                    <div className="task-check">
                        <CheckMark toggled={closed} onToggle={handleTaskClose}/>
                    </div>
                    <div className="task-body">
                        {/* The open card edits the date and the note below, so the summary of them is not repeated */}
                        {detailsShown
                            ? <TaskNameInput value={name} onSave={saveName} maxLength={TASK_NAME_LIMIT}/>
                            : <>
                                <Title dimmedStyle={closed}>{name}</Title>
                                <TaskStatusBar description={summary} dueDate={showDueDate ? dueDate : null} closed={closed}/>
                            </>}
                    </div>
                </div>

                {detailsShown &&
                    <div className="task-form" data-testid="task-form">
                        <DueDatePicker value={dueDate} onChange={saveDate}/>
                        <DescriptionInput
                            placeholder={t('task.description')}
                            value={description ?? ''}
                            onSave={saveDescription}
                            onForceSave={forceSaveDescription}
                            maxLength={TASK_DESCRIPTION_LIMIT}
                        />
                        <div className="task-form-actions">
                            <DeleteButton onDelete={deleteTask}/>
                            {moveTask && <button type="button" className="btn btn-sm btn-outline-secondary task-move" onClick={moveTask}>{moveLabel}</button>}
                            <button type="button" className="btn btn-sm btn-primary" onClick={hideDetails} title={DONE_SHORTCUT}>{t('task.done')}</button>
                        </div>
                    </div>
                }
            </div>
        </div>
    )
}

const DraggableTask: FC<PropsWithChildren<{ provided: DraggableProvided, snapshot: DraggableStateSnapshot }>> = ({ provided, snapshot, children }) => {
    const style = useDayDropStyle(provided.draggableProps.style, snapshot)
    return (
        <div {...provided.draggableProps} {...provided.dragHandleProps} style={style} ref={provided.innerRef}>
            {children}
        </div>
    )
}

interface DraggableWrapperProps {
    id: string
    index: number
    isDraggable: boolean
}

const DraggableWrapper: FC<PropsWithChildren<DraggableWrapperProps>> = ({ id, index, isDraggable, children }) =>
    isDraggable ? (
        <Draggable draggableId={id} index={index}>
            {(provided, snapshot) => (
                <DraggableTask provided={provided} snapshot={snapshot}>{children}</DraggableTask>
            )}
        </Draggable>
    ) : <>{children}</>

const none = <T, >(arr: T[], callback: (value: T, index: number, array: T[]) => unknown): boolean => !arr.some(callback)

const className = (target: any) => target.className instanceof SVGAnimatedString ? target.className.baseVal : target.className ?? ''

const isAnchor = (target: any): boolean => target instanceof HTMLAnchorElement

const isTaskToggle = (target: any): boolean =>
    target === null || !isAnchor(target) && (none(CONTROL_CLASS_NAMES, it => className(target).includes(it)) && isTaskToggle(target.parentNode))

interface Props extends DraggableProps {
    id: string
    name: string
    description?: string | null
    dueDate?: string | null
    showDueDate?: boolean
    closed: boolean
    isDraggable: boolean
    // Whether the change was saved
    saveTask: (id: string, task: UpdateTaskRequest) => Promise<boolean>
    onTaskClose: (id: string) => void
    onTaskDelete: (id: string) => void
    // Moves the task to another open list, e.g. to the later tasks
    onTaskMove?: (id: string) => void
    moveLabel?: string
}

// The due date typed in the name goes to the due date
const nameRequest = (name: string) => {
    const task = extractDueDate(name.trim())
    return { name: task.name, ...task.dueDate && { dueDate: task.dueDate.toISO() } }
}

const Task: FC<Props> = props => {
    const { id, name, description, dueDate, showDueDate = true, isDraggable, index, saveTask, onTaskClose, onTaskDelete, onTaskMove, moveLabel } = props
    const [detailsShown, setDetailsShown] = useState(false)
    const [closed, setClosed] = useState(props.closed)
    const parsedDueDate = useMemo(() => dueDate ? DateTime.fromISO(dueDate) : null, [dueDate])

    const handleTaskClose = useCallback(async () => {
        setClosed(closed => !closed)
        onTaskClose(id)
    }, [id, onTaskClose])

    const handleTaskClick = useCallback((e: MouseEvent<HTMLElement>) => {
        // Only opens: clicks inside an expanded card are for editing, it is closed by a click outside, Escape or Done
        if (isTaskToggle(e.target)) {
            setDetailsShown(true)
        }
    }, [])

    const nameKey = taskKey(id, 'name')
    const descriptionKey = taskKey(id, 'description')

    // The text is kept until it is saved on the device. If that fails, the user still sees it, and it is saved again when
    // the card is closed or shows up next time.
    const sendText = useCallback(async (key: string, text: string, request: UpdateTaskRequest) => {
        const saved = await sendUnsavedText(key, text, () => saveTask(id, request))
        if (!saved) setDetailsShown(true)
    }, [id, saveTask])

    const failedName = useSyncExternalStore(subscribeToUnsavedTexts, () => failedText(nameKey))
    const failedDescription = useSyncExternalStore(subscribeToUnsavedTexts, () => failedText(descriptionKey))

    // Without the failure handling, which reopens the card
    const resendUnsaved = useCallback(() => {
        const unsavedName = unsavedText(nameKey)
        const unsavedDescription = unsavedText(descriptionKey)
        if (unsavedName !== undefined) sendUnsavedText(nameKey, unsavedName, () => saveTask(id, nameRequest(unsavedName)))
        if (unsavedDescription !== undefined) sendUnsavedText(descriptionKey, unsavedDescription, () => saveTask(id, { description: unsavedDescription }))
    }, [id, nameKey, descriptionKey, saveTask])

    const onMount = useEffectEvent(resendUnsaved)
    useEffect(() => onMount(), [])

    const hideDetails = useCallback(() => {
        setDetailsShown(false)
        // After the inputs are gone, as they save what is left on the way out
        setTimeout(resendUnsaved)
    }, [resendUnsaved])

    const saveName = useCallback((name: string) => {
        const request = nameRequest(name)
        sendText(nameKey, name, request)
        return request.name
    }, [nameKey, sendText])

    const saveDescription = useCallback((description: string) => {
        sendText(descriptionKey, description, { description })
    }, [descriptionKey, sendText])

    // The page is going away: the text stays in the local storage until it is saved, if the page is gone before that, it
    // is saved next time
    const forceSaveDescription = useCallback((value: string) => {
        sendUnsavedText(descriptionKey, value, () => saveTask(id, { description: value }))
    }, [id, descriptionKey, saveTask])

    const saveDate = useCallback((date: DateTime | null) => {
        const unchanged = date === null ? parsedDueDate === null : parsedDueDate !== null && date.hasSame(parsedDueDate, 'day')
        if (!unchanged) {
            saveTask(id, { dueDate: date ? date.endOf('day').toUTC().toISO() : null, deleteDueDate: !date })
        }
    }, [id, saveTask, parsedDueDate])

    const deleteTask = useCallback(() => {
        forgetUnsavedText(nameKey)
        forgetUnsavedText(descriptionKey)
        onTaskDelete(id)
    }, [id, nameKey, descriptionKey, onTaskDelete])

    const moveTask = useMemo(() => onTaskMove && (() => onTaskMove(id)), [id, onTaskMove])

    return (
        <DraggableWrapper id={id} index={index} isDraggable={isDraggable}>
            <TaskItem
                name={failedName ?? name}
                description={failedDescription ?? description}
                dueDate={parsedDueDate}
                showDueDate={showDueDate}
                closed={closed}
                detailsShown={detailsShown}
                handleTaskClick={handleTaskClick}
                handleTaskClose={handleTaskClose}
                hideDetails={hideDetails}
                saveName={saveName}
                saveDescription={saveDescription}
                forceSaveDescription={forceSaveDescription}
                saveDate={saveDate}
                deleteTask={deleteTask}
                moveTask={moveTask}
                moveLabel={moveLabel}
            />
        </DraggableWrapper>
    )
}

// A long list shows more tasks a part at a time, the tasks already shown are not rendered again
export default React.memo(Task)
