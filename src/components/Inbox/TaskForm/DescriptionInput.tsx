import React, { FC, useEffect, useRef, useState } from 'react'
import Textarea from 'react-textarea-autosize'
import { useDebouncedCallback } from 'use-debounce'

interface Props {
    value: string
    placeholder: string
    maxLength: number
    onSave: (value: string) => void
    onForceSave: (value: string) => void
}

export const DescriptionInput: FC<Props> = ({ value, placeholder, maxLength, onSave, onForceSave }) => {
    const [draft, setDraft] = useState(value)
    const committed = useRef(value)
    const textarea = useRef<HTMLTextAreaElement | null>(null)

    useEffect(() => {
        committed.current = value
        // Do not overwrite what the user is typing with a (possibly older) value that came from the server
        if (document.activeElement !== textarea.current) {
            setDraft(value)
        }
    }, [value])

    const save = useDebouncedCallback((description: string) => {
        if (description !== committed.current) {
            committed.current = description
            onSave(description)
        }
    }, 500)

    useEffect(() => () => {
        save.flush()
    }, [save])

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden' && save.isPending()) {
                save.cancel()
                committed.current = draft
                onForceSave(draft)
            }
        }
        window.addEventListener('visibilitychange', handleVisibilityChange)
        return () => window.removeEventListener('visibilitychange', handleVisibilityChange)
    }, [draft, onForceSave, save])

    return (
        <Textarea
            ref={textarea}
            placeholder={placeholder}
            value={draft}
            onChange={e => {
                setDraft(e.target.value)
                save(e.target.value)
            }}
            onBlur={() => save.flush()}
            minRows={2}
            maxRows={15}
            className="form-control"
            maxLength={maxLength}
        />
    )
}
