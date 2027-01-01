import React, { StrictMode, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { Provider } from 'react-redux'
import { createRoot } from 'react-dom/client'
import './base.css'
import './index.css'
import './i18n'
import { store } from './redux/store'
import { api, refreshTasksOnChange, refreshTasksOnReturn } from './redux/api'
import { persistCache, readCache, showCachedTasks, TASK_LISTS } from './redux/cache'
import { TASK_LIST_PATHS } from './models/appModel'
import Root from './components/Root'
import ScheduleView from './components/Schedule/ScheduleView'
import InboxView from './components/Inbox/InboxView'
import PrivacyView from './components/Privacy/PrivacyView'
import LoginView from './components/Authentication/LoginView'
import { setTheme } from './utils/theme'
import Fallback from './components/Fallback'
import FeedbackView from './components/Feedback/FeedbackView'
import ErrorView from './components/Error/ErrorView'

const container = document.getElementById('root') as Element
const root = createRoot(container)

const router = createBrowserRouter([
    {
        path: '/',
        element: <Root/>,
        errorElement: <ErrorView/>,
        children: [
            {
                path: '/',
                element: <InboxView/>
            },
            {
                path: '/later',
                element: <InboxView/>
            },
            {
                path: '/closed',
                element: <InboxView/>
            },
            {
                path: '/schedule',
                element: <ScheduleView/>
            },
            {
                path: '/feedback',
                element: <FeedbackView/>
            }
        ]
    },
    {
        path: '/login',
        element: <LoginView/>
    },
    {
        path: '/privacy',
        element: <PrivacyView/>
    }
])

const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
setTheme(mediaQuery.matches ? 'dark' : 'light')
mediaQuery.addEventListener('change', ({ matches }) => setTheme(matches ? 'dark' : 'light'))

// Show the tasks from the last visit at once, then refresh them. The user and the tasks are requested in parallel.
const cache = readCache()
showCachedTasks(store, cache)
const { pathname } = window.location
if (!['/login', '/privacy'].includes(pathname)) {
    store.dispatch(api.endpoints.fetchUser.initiate())
    // The tasks of the current page, and the cached ones, otherwise they would stay as they were at the last visit
    TASK_LISTS
        .filter(type => pathname === TASK_LIST_PATHS[type] || cache?.lists?.[type])
        .forEach(type => store.dispatch(api.endpoints.fetchTaskList.initiate(type, { forceRefetch: true })))
    if (pathname === '/schedule' || cache?.schedule) store.dispatch(api.endpoints.fetchSchedule.initiate(undefined, { forceRefetch: true }))
    refreshTasksOnReturn(store.dispatch, store.getState)
    refreshTasksOnChange(store.dispatch, store.getState)
}
persistCache(store)

root.render(
    <StrictMode>
        <Provider store={store}>
            <Suspense fallback={<Fallback/>}>
                <RouterProvider router={router}/>
            </Suspense>
        </Provider>
    </StrictMode>
)
