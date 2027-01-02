import { FormEvent, useCallback } from 'react'
import { fitHeight } from './NewTaskTextarea'
import { forgetUnsavedText, keepUnsavedText, sendingKey, unsavedText } from '../../redux/unsaved'

/**
 * An input for new tasks that never loses what the user typed: the text is kept until the back end confirms the task,
 * and if it fails the text comes back to the input, in front of what the user started typing meanwhile.
 * With `onFailedAway`, the owner brings the input back when the save fails after the input was gone.
 */
export const useNewTaskInput = (
    key: string,
    onAdd: (name: string) => Promise<boolean>,
    onFailedAway?: () => void
) => {
    const onInput = useCallback((e: FormEvent<HTMLTextAreaElement>) => {
        const value = e.currentTarget.value
        if (value.trim()) keepUnsavedText(key, value)
        else forgetUnsavedText(key)
    }, [key])

    const submit = useCallback(async (input: HTMLTextAreaElement) => {
        const name = input.value.trim()
        const sending = sendingKey(key)
        keepUnsavedText(sending, name)
        forgetUnsavedText(key)
        input.value = ''
        fitHeight(input)
        const saved = await onAdd(name)
        forgetUnsavedText(sending)
        if (saved) return
        const typed = (input.isConnected ? input.value : unsavedText(key) ?? '').trim()
        const text = typed ? `${name} ${typed}` : name
        keepUnsavedText(key, text)
        if (input.isConnected) {
            input.value = text
            fitHeight(input)
        }
        else onFailedAway?.()
    }, [key, onAdd, onFailedAway])

    return { defaultValue: unsavedText(key) ?? '', onInput, submit }
}
