import React, { FC, Ref, TextareaHTMLAttributes, useImperativeHandle, useLayoutEffect, useRef } from 'react'

export const fitHeight = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
}

// A task name is one line, a pasted line break becomes a space of the same length, so the caret stays where it was
const joinLines = (textarea: HTMLTextAreaElement) => {
    if (!/[\r\n]/.test(textarea.value)) return
    const { selectionStart, selectionEnd } = textarea
    textarea.value = textarea.value.replace(/[\r\n]/g, ' ')
    textarea.setSelectionRange(selectionStart, selectionEnd)
}

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows' | 'className'> & {
    ref?: Ref<HTMLTextAreaElement>
}

/**
 * The input for a new task: it grows with the text, so a long thought can be read before it is added,
 * and Enter never inserts a line break, the owner handles it to add the task.
 */
export const NewTaskTextarea: FC<Props> = ({ ref, onInput, onKeyDown, ...props }) => {
    const textarea = useRef<HTMLTextAreaElement>(null)
    useImperativeHandle(ref, () => textarea.current!)

    useLayoutEffect(() => {
        const element = textarea.current!
        fitHeight(element)
        const refit = () => fitHeight(element)
        window.addEventListener('resize', refit)
        return () => window.removeEventListener('resize', refit)
    }, [])

    return (
        <textarea
            {...props}
            ref={textarea}
            rows={1}
            className="form-control task-input"
            onInput={e => {
                joinLines(e.currentTarget)
                fitHeight(e.currentTarget)
                onInput?.(e)
            }}
            onKeyDown={e => {
                if (e.key === 'Enter') e.preventDefault()
                onKeyDown?.(e)
            }}
        />
    )
}
