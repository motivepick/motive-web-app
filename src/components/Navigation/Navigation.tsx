import React from 'react'
import DropdownNav from './DropdownNav'
import ExpandedNav from './ExpandedNav'
import SearchButton from './SearchButton'
import './Navigation.css'

interface NavigationProps {
    isTemporaryUserLoggedIn?: boolean
    onSynchronize: () => void
    onLogout: () => void
}

const Navigation: React.FC<NavigationProps> = ({ isTemporaryUserLoggedIn, onSynchronize, onLogout }) =>
    <nav className="app-nav">
        <ul className="app-nav-links">
            <ExpandedNav/>
        </ul>
        <SearchButton/>
        <DropdownNav onSynchronize={onSynchronize} onLogout={onLogout} isTemporaryUserLoggedIn={isTemporaryUserLoggedIn}/>
    </nav>

export default Navigation
