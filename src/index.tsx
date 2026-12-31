import React, { StrictMode, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Provider } from 'react-redux'
import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import './i18n'
import { store } from './redux/store'
import { api } from './redux/api'
import { fetchTaskLists, showCachedInbox } from './redux/reducers/tasksSlice'
import { persistCache, readCache } from './redux/cache'
import { TASK_LIST_ID } from './models/appModel'
import { DEFAULT_LIMIT } from './config'
import Root from './components/Root'
import ScheduleView from './components/Schedule/ScheduleView'
import InboxView from './components/Inbox/InboxView'
import PrivacyView from './components/Privacy/PrivacyView'
import LoginView from './components/Authentication/LoginView'
import { setTheme } from './utils/theme'
import { library } from '@fortawesome/fontawesome-svg-core'
import Fallback from './components/Fallback'
import { faBars, faComment, faRightFromBracket, faRotate } from '@fortawesome/free-solid-svg-icons'
import { faGithub, faVk } from '@fortawesome/free-brands-svg-icons'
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

library.add(faBars, faRightFromBracket, faGithub, faVk, faRotate, faComment)

// Show the tasks from the last visit at once, then refresh them. The user and the tasks are requested in parallel.
const cache = readCache()
if (cache?.inbox) store.dispatch(showCachedInbox(cache.inbox))
// eslint-disable-next-line no-undefined
if (cache?.schedule) store.dispatch(api.util.upsertQueryData('fetchSchedule', undefined, cache.schedule))
if (!['/login', '/privacy'].includes(window.location.pathname)) {
    store.dispatch(api.endpoints.fetchUser.initiate())
    if (window.location.pathname === '/') store.dispatch(fetchTaskLists({ type: TASK_LIST_ID.INBOX, offset: 0, limit: DEFAULT_LIMIT }))
    if (window.location.pathname === '/schedule') store.dispatch(api.endpoints.fetchSchedule.initiate())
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
