import React, { StrictMode, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { Provider } from 'react-redux'
import { createRoot } from 'react-dom/client'
import './base.css'
import './index.css'
import './i18n'
import { store } from './redux/store'
import { api } from './redux/api'
import { persistCache } from './redux/cache'
import { API_URL } from './config'
import { LocalTasks } from './sync/localTasks'
import { TaskSync } from './sync/taskSync'
import { notifySaveFailed, Tasks } from './sync/tasks'
import { TasksProvider } from './sync/TasksContext'
import { registerServiceWorker } from './serviceWorker/register'
import Root from './components/Root'
import ScheduleView from './components/Schedule/ScheduleView'
import InboxView from './components/Inbox/InboxView'
import PrivacyView from './components/Privacy/PrivacyView'
import LoginView from './components/Authentication/LoginView'
import { setTheme } from './utils/theme'
import Fallback from './components/Fallback'
import FeedbackView from './components/Feedback/FeedbackView'
import SearchView from './components/Search/SearchView'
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
                path: '/search',
                element: <SearchView/>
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

// The account the tasks on the device belong to, null if the user is logged out
const accountId = async (): Promise<string | null> => {
    const { data, error } = await store.dispatch(api.endpoints.fetchUser.initiate(undefined, { subscribe: false }))
    if (data) return data.accountId
    if (error && 'status' in error && error.status === 401) return null
    throw new Error('The user is unknown')
}

const start = async () => {
    // The tasks from the device show at once, the sync brings the changes made elsewhere
    const local = await LocalTasks.open()
    const taskSync = new TaskSync(local, {
        apiUrl: API_URL ?? '',
        accountId,
        onRejected: notifySaveFailed,
        // The app goes to the login page
        onUnauthorized: () => store.dispatch(api.endpoints.fetchUser.initiate(undefined, { forceRefetch: true, subscribe: false }))
    })
    const sync = () => void taskSync.sync()
    const tasks = new Tasks(local, sync)
    if (!['/login', '/privacy'].includes(window.location.pathname)) {
        store.dispatch(api.endpoints.fetchUser.initiate())
        taskSync.start()
    }
    persistCache(store)
    // In development Vite serves the code, a cached copy would hide the changes
    if (import.meta.env.PROD) registerServiceWorker()

    root.render(
        <StrictMode>
            <Provider store={store}>
                <TasksProvider tasks={tasks} sync={sync}>
                    <Suspense fallback={<Fallback/>}>
                        <RouterProvider router={router}/>
                    </Suspense>
                </TasksProvider>
            </Provider>
        </StrictMode>
    )
}

void start()
