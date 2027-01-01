import { configureStore } from '@reduxjs/toolkit'
import { api } from './api'
import { REDUX_DEV_TOOLS_ENABLED } from '../config'

export const createStore = () => configureStore({
    reducer: {
        [api.reducerPath]: api.reducer
    },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(api.middleware),
    devTools: REDUX_DEV_TOOLS_ENABLED
})

export const store = createStore()

export type AppStore = typeof store
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
