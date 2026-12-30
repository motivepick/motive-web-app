import React, { FC, KeyboardEvent, useEffect, useRef, useState } from 'react'

interface Props {
    value: string
    maxLength: number
    onSave: (value: string) => string
}

export const TaskNameInput: FC<Props> = ({ value, maxLength, onSave }) => {
    const [draft, setDraft] = useState(value)
    const committed = useRef(value)
    const cancelled = useRef(false)

    useEffect(() => {
        committed.current = value
        setDraft(value)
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

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.currentTarget.blur()
        } else if (e.key === 'Escape' && draft !== committed.current) {
            // The first Escape reverts the edit, the second one (handled by the task) closes the form
            e.stopPropagation()
            cancelled.current = true
            e.currentTarget.blur()
        }
    }

    return (
        <input
            type="text"
            value={draft}
            className="form-control task-name-input"
            onChange={e => setDraft(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            maxLength={maxLength}
            data-testid="input-text"
        />
    )
}
