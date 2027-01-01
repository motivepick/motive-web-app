import React, { createContext, FC, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { onSaveFailed } from '../../sync/tasks'

import './UndoToast.css'

const UNDO_TIMEOUT_MS = 5000

type ShowUndoToast = (message: string, onUndo: () => void) => void

interface Toast {
    id: number
    message: string
    onUndo?: () => void
}

const UndoToastContext = createContext<ShowUndoToast>(() => {
    // No-op outside of the provider
})

export const useUndoToast = (): ShowUndoToast => useContext(UndoToastContext)

export const UndoToastProvider: FC<PropsWithChildren> = ({ children }) => {
    const { t } = useTranslation()
    const [toast, setToast] = useState<Toast | null>(null)

    useEffect(() => {
        if (!toast) return
        const timeout = setTimeout(() => setToast(null), UNDO_TIMEOUT_MS)
        return () => clearTimeout(timeout)
    }, [toast])

    const show = useCallback<ShowUndoToast>((message, onUndo) => setToast({ id: Date.now(), message, onUndo }), [])

    // A change that was not saved or the back end did not take, there is nothing to undo
    useEffect(() => onSaveFailed(() => setToast({ id: Date.now(), message: t('saveFailed') })), [t])

    const undo = () => {
        toast?.onUndo?.()
        setToast(null)
    }

    return (
        <UndoToastContext.Provider value={show}>
            {children}
            <div className="undo-toast-container" aria-live="polite">
                {toast &&
                    <div key={toast.id} className="undo-toast" role="status">
                        <div className="undo-toast-message">{toast.message}</div>
                        {toast.onUndo && <button type="button" className="btn btn-link undo-toast-button" onClick={undo}>{t('undo')}</button>}
                    </div>}
            </div>
        </UndoToastContext.Provider>
    )
}
