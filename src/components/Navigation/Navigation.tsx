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
    <nav className="navbar navbar-expand app-nav">
        <div className="collapse navbar-collapse">
            <ul className="navbar-nav me-auto app-nav-links">
                <ExpandedNav onAllTasksClick={onAllTasksClick}/>
            </ul>
            <ul className="navbar-nav ml-auto">
                <DropdownNav onSynchronize={onSynchronize} isTemporaryUserLoggedIn={isTemporaryUserLoggedIn}/>
            </ul>
        </div>
    </nav>

export default Navigation
