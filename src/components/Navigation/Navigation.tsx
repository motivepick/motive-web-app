import React from 'react'
import DropdownNav from './DropdownNav'
import ExpandedNav from './ExpandedNav'
import './Navigation.css'

interface NavigationProps {
    isTemporaryUserLoggedIn?: boolean
    onAllTasksClick?: () => void
    onSynchronize: () => void
}

const Navigation: React.FC<NavigationProps> = ({ isTemporaryUserLoggedIn, onAllTasksClick, onSynchronize }) =>
    <nav className="app-nav">
        <ul className="app-nav-links">
            <ExpandedNav onAllTasksClick={onAllTasksClick}/>
        </ul>
        <DropdownNav onSynchronize={onSynchronize} isTemporaryUserLoggedIn={isTemporaryUserLoggedIn}/>
    </nav>

export default Navigation
