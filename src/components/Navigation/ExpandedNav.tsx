import React, { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useRoute } from 'wouter'

const ExpandedNav: React.FC = () => {
    const { t } = useTranslation()
    // The later and the closed tasks are a part of all tasks
    const [later] = useRoute('/later')
    const [closed] = useRoute('/closed')
    return <Fragment>
        <li>
            <Link to="/" className={active => `nav-link ${active || later || closed ? 'active' : ''}`}>{t('allTasks')}</Link>
        </li>
        <li>
            <Link to="/schedule" className={active => `nav-link ${active ? 'active' : ''}`}>{t('schedule')}</Link>
        </li>
    </Fragment>
}

export default ExpandedNav
