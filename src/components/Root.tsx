import React, { FC, useCallback, useEffect } from 'react'
import { Outlet } from 'react-router'
import { useDispatch } from 'react-redux'
import { AppDispatch } from '../redux/store'
import Navigation from './Navigation/Navigation'
import Footer from './common/Footer'
import { api, TASKS_TAG, useFetchUserQuery } from '../redux/api'
import Spinner from './common/Spinner'
import ProtectedRoute from './ProtectedRoute'
import { UndoToastProvider } from './common/UndoToast'
import { clearCache, readCache } from '../redux/cache'

const cachedUser = readCache()?.user

const Root: FC = () => {
    const dispatch = useDispatch<AppDispatch>()

    // Loads again the lists on the screen, the others are dropped and load when they are opened
    const handleSynchronize = useCallback(() => dispatch(api.util.invalidateTags([TASKS_TAG])), [dispatch])

    const { data, isLoading, error } = useFetchUserQuery()
    // The user from the last visit lets the app show up at once, the request only confirms the session is still alive
    const user = data ?? (isLoading ? cachedUser : null)

    const loggedOut = !!error && 'status' in error && error.status === 401
    useEffect(() => {
        if (loggedOut) clearCache()
    }, [loggedOut])

    return (
        <UndoToastProvider>
            <div className="app-container">
                {isLoading && !user ? <Spinner/> : <ProtectedRoute isAllowed={!!user} redirectPath="/login">
                    <Navigation isTemporaryUserLoggedIn={user?.temporary} onSynchronize={handleSynchronize}/>
                    <Outlet/>
                    <Footer/>
                </ProtectedRoute>}
            </div>
        </UndoToastProvider>
    )
}

export default Root
