import React, { FC } from 'react'
import { t } from '../../i18n'
import './NoTasksImage.css'

const NoTasksImage: FC = () => {
    return (
        <div className="no-tasks">
            <img src={t('noTasksImg')} alt={t('noTasksAlt')}/>
        </div>
    )
}

export default NoTasksImage
