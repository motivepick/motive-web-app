import React, { FC } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

const ErrorView: FC = () => {
    const { t } = useTranslation()
    const error = useRouteError()
    const notFound = isRouteErrorResponse(error) && error.status === 404
    return (
        <div className="app-container">
            <main className="page page-centered">
                <img className="page-logo" src="/logo.png" alt="Milestone Logo"/>
                <h1 className="page-title">{notFound ? t('notFound.title') : t('notFound.error')}</h1>
                {notFound && <p className="page-subtitle">404</p>}
                <Link to="/" className="btn btn-primary">{t('notFound.back')}</Link>
            </main>
        </div>
    )
}

export default ErrorView
