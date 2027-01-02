import React, { FC, PropsWithChildren } from 'react'
import { Redirect } from 'wouter'

interface Props {
    isAllowed: boolean,
    redirectPath: string
}

const ProtectedRoute: FC<PropsWithChildren<Props>> = ({ isAllowed, redirectPath, children }) =>
    isAllowed ? <>{children}</> : <Redirect to={redirectPath} replace/>

export default ProtectedRoute
