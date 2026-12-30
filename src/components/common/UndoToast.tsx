import React, { createContext, FC, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import './UndoToast.css'

const UNDO_TIMEOUT_MS = 5000

type ShowUndoToast = (message: string, onUndo: () => void) => void

interface Toast {
    id: number
    message: string
    onUndo: () => void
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

    const undo = () => {
        toast?.onUndo()
        setToast(null)
    }

    return (
        <UndoToastContext.Provider value={show}>
            {children}
            <div className="undo-toast-container" aria-live="polite">
                {toast &&
                    <div key={toast.id} className="toast show text-bg-dark border-0" role="status">
                        <div className="d-flex align-items-center">
                            <div className="toast-body">{toast.message}</div>
                            <button type="button" className="btn btn-link undo-toast-button ms-auto me-2" onClick={undo}>{t('undo')}</button>
                        </div>
                    </div>}
            </div>
        </UndoToastContext.Provider>
    )
}
