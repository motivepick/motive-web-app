import React from 'react'
import DropdownNav from './DropdownNav'
import ExpandedNav from './ExpandedNav'
import './Navigation.css'

interface NavigationProps {
    isTemporaryUserLoggedIn?: boolean
    onSynchronize: () => void
}

const Navigation: React.FC<NavigationProps> = ({ isTemporaryUserLoggedIn, onSynchronize }) =>
    <nav className="app-nav">
        <ul className="app-nav-links">
            <ExpandedNav/>
        </ul>
        <DropdownNav onSynchronize={onSynchronize} isTemporaryUserLoggedIn={isTemporaryUserLoggedIn}/>
    </nav>

export default Navigation
