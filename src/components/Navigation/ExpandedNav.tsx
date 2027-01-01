import React, { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useMatch } from 'react-router'

const ExpandedNav: React.FC = () => {
    const { t } = useTranslation()
    // The later and the closed tasks are a part of all tasks
    const later = useMatch('/later')
    const closed = useMatch('/closed')
    return <Fragment>
        <li>
            <NavLink to="/" className={({ isActive }) => `nav-link ${isActive || later || closed ? 'active' : ''}`}>{t('allTasks')}</NavLink>
        </li>
        <li>
            <NavLink to="/schedule" className="nav-link">{t('schedule')}</NavLink>
        </li>
    </Fragment>
}

export default ExpandedNav
