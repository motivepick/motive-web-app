import React, { FC, PropsWithChildren, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import Navigation from './Navigation/Navigation'
import Footer from './common/Footer'
import { useFetchUserQuery } from '../redux/api'
import Spinner from './common/Spinner'
import ProtectedRoute from './ProtectedRoute'
import { UndoToastProvider } from './common/UndoToast'
import { clearCache, readCache } from '../redux/cache'
import { useSync, useTasks } from '../sync/TasksContext'
import { clearUnsavedTexts } from '../redux/unsaved'
import { API_URL } from '../config'

const cachedUser = readCache()?.user

const Root: FC<PropsWithChildren> = ({ children }) => {
    const handleSynchronize = useSync()

    const { data, isLoading, error } = useFetchUserQuery()
    const loggedOut = !!error && 'status' in error && error.status === 401
    // The user from the last visit lets the app show up at once and work offline, only the back end can log them out
    const user = data ?? (loggedOut ? null : cachedUser)
    useEffect(() => {
        if (loggedOut) clearCache()
    }, [loggedOut])

    const { t } = useTranslation()
    const { local } = useTasks()
    const temporary = user?.temporary
    const handleLogout = useCallback(async () => {
        // The tasks of a temporary user are deleted anyway, the menu item says so
        if (!temporary && await local.hasPending() && !window.confirm(t('logoutWithUnsyncedChanges'))) return
        clearCache()
        clearUnsavedTexts()
        await local.wipe()
        window.location.href = `${API_URL}/logout`
    }, [temporary, local, t])

    return (
        <UndoToastProvider>
            <div className="app-container">
                {isLoading && !user ? <Spinner/> : <ProtectedRoute isAllowed={!!user} redirectPath="/login">
                    <Navigation isTemporaryUserLoggedIn={user?.temporary} onSynchronize={handleSynchronize} onLogout={handleLogout}/>
                    {children}
                    <Footer/>
                </ProtectedRoute>}
            </div>
        </UndoToastProvider>
    )
}

export default Root
