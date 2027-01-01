import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { IRephrasedTask, IUser } from '../models/appModel'
import { API_URL } from '../config'

// The tasks are not here: they live on the device and are synced with the back end, see TaskSync
export const api = createApi({
    reducerPath: 'api',
    baseQuery: fetchBaseQuery({ baseUrl: API_URL, credentials: 'include' }),
    endpoints: (builder) => ({
        rephraseTask: builder.mutation<IRephrasedTask, string>({
            query: (originalTask) => ({
                url: '/rephrase',
                method: 'POST',
                body: originalTask
            })
        }),
        fetchUser: builder.query<IUser, void>({
            query: () => '/user'
        })
    })
})

export const {
    useRephraseTaskMutation,
    useFetchUserQuery
} = api
