import React, { FC } from 'react'
import { Link } from 'wouter'
import { useTranslation } from 'react-i18next'

interface Props {
    notFound?: boolean
}

const ErrorView: FC<Props> = ({ notFound = false }) => {
    const { t } = useTranslation()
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
