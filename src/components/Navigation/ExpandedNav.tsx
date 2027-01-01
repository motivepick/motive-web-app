import React, { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'

interface ExpandedNavProps {
  onAllTasksClick?: () => void
}

const ExpandedNav: React.FC<ExpandedNavProps> = ({ onAllTasksClick }) => {
  const { t } = useTranslation()
  return <Fragment>
      <li>
          <NavLink to="/" className="nav-link" onClick={onAllTasksClick}>{t('allTasks')}</NavLink>
      </li>
      <li>
          <NavLink to="/schedule" className="nav-link">{t('schedule')}</NavLink>
      </li>
  </Fragment>
}

export default ExpandedNav