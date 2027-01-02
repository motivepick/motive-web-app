import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass'
import React, { FC, MouseEvent, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'wouter'
import Icon from '../Icon'
import { SEARCH_INPUT_ID, SEARCH_OPENED_IN_APP } from '../Search/SearchView'

const isTyping = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

// On a Mac, Ctrl+K deletes the rest of the line in the inputs
const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const SHORTCUT = isMac ? '⌘K' : 'Ctrl+K'

/** Opens the search, also by Cmd+K (Ctrl+K not on a Mac) anywhere and by "/" when not typing */
const SearchButton: FC = () => {
    const { t } = useTranslation()
    const [, navigate] = useLocation()

    // In the search, the query is selected to type a new one
    const open = useCallback(() => {
        const input = document.getElementById(SEARCH_INPUT_ID) as HTMLInputElement | null
        if (input) input.select()
        else navigate('/search', { state: SEARCH_OPENED_IN_APP })
    }, [navigate])

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target)
            const commandK = event.key.toLowerCase() === 'k' && (isMac ? event.metaKey : event.ctrlKey) && !event.altKey && !event.shiftKey
            if (!slash && !commandK) return
            event.preventDefault()
            open()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [open])

    // A click with a modifier opens the search in a new tab as any link does
    const onClick = useCallback((event: MouseEvent) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        open()
    }, [open])

    return (
        <Link
            to="/search"
            state={SEARCH_OPENED_IN_APP}
            className={active => `app-nav-icon-button ${active ? 'active' : ''}`}
            onClick={onClick}
            aria-label={t('search.title')}
            title={`${t('search.title')} (${SHORTCUT})`}
        >
            <Icon icon={faMagnifyingGlass}/>
        </Link>
    )
}

export default SearchButton
