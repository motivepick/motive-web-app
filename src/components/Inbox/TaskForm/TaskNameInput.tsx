import React, { FC, KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { t } from '../../../i18n'

interface Props {
    value: string
    maxLength: number
    onSave: (value: string) => string
}

export const TaskNameInput: FC<Props> = ({ value, maxLength, onSave }) => {
    const [draft, setDraft] = useState(value)
    const [previousValue, setPreviousValue] = useState(value)
    const committed = useRef(value)
    const cancelled = useRef(false)
    const textarea = useRef<HTMLTextAreaElement>(null)

    // Grows with the text, so a long title keeps wrapping exactly like it did before the task was opened
    useLayoutEffect(() => {
        const element = textarea.current
        if (!element) return
        element.style.height = 'auto'
        element.style.height = `${element.scrollHeight}px`
    }, [draft])

    // The saved name can also change from the outside, for example when the due date is cut off from it
    if (value !== previousValue) {
        setPreviousValue(value)
        setDraft(value)
    }

    useEffect(() => {
        committed.current = value
    }, [value])

    const handleBlur = () => {
        const trimmed = draft.trim()
        if (cancelled.current || !trimmed || trimmed === committed.current) {
            cancelled.current = false
            setDraft(committed.current)
            return
        }
        const saved = onSave(trimmed)
        committed.current = saved
        setDraft(saved)
    }

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
        } else if (e.key === 'Escape' && draft !== committed.current) {
            // The first Escape reverts the edit, the second one (handled by the task) closes the form
            e.stopPropagation()
            cancelled.current = true
            e.currentTarget.blur()
        }
    }

    return (
        <textarea
            ref={textarea}
            rows={1}
            value={draft}
            className="form-control task-name-input"
            aria-label={t('task.name')}
            onChange={e => setDraft(e.target.value.replace(/\n/g, ' '))}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            maxLength={maxLength}
            data-testid="input-text"
        />
    )
}
