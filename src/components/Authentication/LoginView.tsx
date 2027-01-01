import { faGithub, faVk } from '@fortawesome/free-brands-svg-icons'
import React, { FC, PropsWithChildren, useCallback, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { API_URL, CONTACT_EMAIL, GITHUB_AUTH_URL, GITHUB_REPOSITORY_URL, VK_AUTH_URL } from '../../config'
import Icon from '../Icon'

interface LoginViewProps {
    disabled?: boolean
}

interface Props {
    to?: string
    title?: string
}

export const LinkText: FC<PropsWithChildren<Props>> = (props) =>
    <a href={props.to || '#'} target="_blank" rel="noreferrer" title={props.title || ''}>
        {props.children}
    </a>

const LoginView: FC<LoginViewProps> = () => {
    const { t } = useTranslation()
    const [disabled, setDisabled] = useState(false)
    const handleLogin = useCallback(() => setDisabled(true), [])

    return (
        <div className="app-container">
            <main className="page page-centered">
                <img className="page-logo" src="/logo.png" alt="Milestone Logo"/>
                <h1 className="page-title">{t('welcome')}</h1>
                <p className="page-subtitle">
                    <Trans i18nKey="description" components={{ 'link1': <LinkText to={GITHUB_REPOSITORY_URL}/> }}/>
                </p>
                <div className="page-actions">
                    <a
                        aria-disabled={disabled}
                        onClick={handleLogin}
                        role="button"
                        className={`btn btn-outline-secondary${disabled ? ' disabled' : ''}`}
                        href={GITHUB_AUTH_URL}
                    >
                        <Icon icon={faGithub}/> {t('login.github')}
                    </a>
                    <a
                        aria-disabled={disabled}
                        onClick={handleLogin}
                        role="button"
                        className={`btn btn-outline-secondary${disabled ? ' disabled' : ''}`}
                        href={VK_AUTH_URL}
                    >
                        <Icon icon={faVk}/> {t('login.vk')}
                    </a>
                </div>
                <div className="page-actions mt-3">
                    <a
                        aria-disabled={disabled}
                        onClick={handleLogin}
                        role="button"
                        className={`btn btn-primary${disabled ? ' disabled' : ''}`}
                        href={`${API_URL}/temporary/login`}
                    >
                        {t('tryWithoutLogin')}
                    </a>
                </div>
            </main>
            <footer className="page-footer">
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> · <Link to="/privacy">{t('privacyPolicy')}</Link>
            </footer>
        </div>
    )
}

export default LoginView
