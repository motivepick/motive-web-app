import React, { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useMatch } from 'react-router'

const ExpandedNav: React.FC = () => {
    const { t } = useTranslation()
    // The closed tasks are a part of all tasks
    const closed = useMatch('/closed')
    return <Fragment>
        <li>
            <NavLink to="/" className={({ isActive }) => `nav-link ${isActive || closed ? 'active' : ''}`}>{t('allTasks')}</NavLink>
        </li>
        <li>
            <NavLink to="/schedule" className="nav-link">{t('schedule')}</NavLink>
        </li>
    </Fragment>
}

export default ExpandedNav
