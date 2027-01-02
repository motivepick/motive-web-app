import { faGithub, faVk } from '@fortawesome/free-brands-svg-icons'
import React, { FC, PropsWithChildren, useCallback, useState } from 'react'
import { t } from '../../i18n'
import { Link } from 'wouter'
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

// The description with the link in the place the translation marks as <link1>...</link1>
const Description: FC = () => {
    const [before, link, after] = t('description').split(/<\/?link1>/)
    return <>{before}<LinkText to={GITHUB_REPOSITORY_URL}>{link}</LinkText>{after}</>
}

const LoginView: FC<LoginViewProps> = () => {
    const [disabled, setDisabled] = useState(false)
    const handleLogin = useCallback(() => setDisabled(true), [])

    return (
        <div className="app-container">
            <main className="page page-centered">
                <img className="page-logo" src="/logo.png" alt="Milestone Logo"/>
                <h1 className="page-title">{t('welcome')}</h1>
                <p className="page-subtitle">
                    <Description/>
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
