import { faBars, faComment, faRightFromBracket, faRotate } from '@fortawesome/free-solid-svg-icons'
import { faGithub, faVk } from '@fortawesome/free-brands-svg-icons'
import React, { FC, KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { API_URL, GITHUB_AUTH_URL, VK_AUTH_URL } from '../../config'
import Icon from '../Icon'
import { NavLink } from 'react-router'
import { clearCache } from '../../redux/cache'
import { clearUnsavedTexts } from '../../redux/unsaved'

interface Props {
    onSynchronize: () => void
    isTemporaryUserLoggedIn?: boolean
}

const DropdownNav: FC<Props> = ({ onSynchronize, isTemporaryUserLoggedIn }) => {
    const { t } = useTranslation()

    const handleVkLogin = useCallback(() => window.location.href = VK_AUTH_URL, [])
    const handleGitHubLogin = useCallback(() => window.location.href = GITHUB_AUTH_URL, [])
    const handleLogout = useCallback(() => {
        clearCache()
        clearUnsavedTexts()
        window.location.href = `${API_URL}/logout`
    }, [])

    const [open, setOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)
    const toggleRef = useRef<HTMLButtonElement>(null)

    const items = () => [...containerRef.current?.querySelectorAll<HTMLElement>('.dropdown-item') ?? []]

    useEffect(() => {
        if (!open) return
        // Clicking or tabbing anywhere outside closes the menu
        const closeOnOutside = (event: Event) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
        }
        document.addEventListener('pointerdown', closeOnOutside)
        document.addEventListener('focusin', closeOnOutside)
        return () => {
            document.removeEventListener('pointerdown', closeOnOutside)
            document.removeEventListener('focusin', closeOnOutside)
        }
    }, [open])

    // Like in native menus, Escape closes the menu and the arrows move between the items
    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (event.key === 'Escape' && open) {
            setOpen(false)
            toggleRef.current?.focus()
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setOpen(true)
            // The items exist only after the menu renders open
            requestAnimationFrame(() => {
                const all = items()
                const current = all.indexOf(document.activeElement as HTMLElement)
                const step = event.key === 'ArrowDown' ? 1 : -1
                const next = current === -1 ? (step === 1 ? 0 : all.length - 1) : (current + step + all.length) % all.length
                all[next]?.focus()
            })
        }
    }, [open])

    // Choosing an item closes the menu
    const closeOnItemClick = useCallback((event: React.MouseEvent) => {
        if ((event.target as HTMLElement).closest('.dropdown-item')) setOpen(false)
    }, [])

    return (
        <div className="dropdown" ref={containerRef} onKeyDown={handleKeyDown}>
            <button
                type="button"
                className="app-nav-menu-toggle"
                aria-label="Menu"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                ref={toggleRef}
            >
                <Icon icon={faBars}/>
            </button>
            {open && <ul className="dropdown-menu show" role="menu" onClick={closeOnItemClick}>
                <li>
                    <button type="button" className="dropdown-item" role="menuitem" onClick={onSynchronize}>
                        <Icon icon={faRotate}/> {t('synchronize')}
                    </button>
                </li>
                {isTemporaryUserLoggedIn && <>
                    <li>
                        <button type="button" className="dropdown-item" role="menuitem" onClick={handleGitHubLogin}>
                            <Icon icon={faGithub}/> {t('login.github')}
                        </button>
                    </li>
                    <li>
                        <button type="button" className="dropdown-item" role="menuitem" onClick={handleVkLogin}>
                            <Icon icon={faVk}/> {t('login.vk')}
                        </button>
                    </li>
                </>}
                <li>
                    <NavLink to="/feedback" className="dropdown-item" role="menuitem">
                        <Icon icon={faComment}/> {t('giveFeedback')}
                    </NavLink>
                </li>
                <li><hr className="dropdown-divider"/></li>
                <li>
                    <button type="button" className="text-danger dropdown-item" role="menuitem" onClick={handleLogout}>
                        <Icon icon={faRightFromBracket}/> {isTemporaryUserLoggedIn ? t('deleteTasksAndLogout') : t('logout')}
                    </button>
                </li>
            </ul>}
        </div>
    )
}

export default DropdownNav
