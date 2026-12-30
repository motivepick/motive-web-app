import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'
import './NoTasksImage.css'

const NoTasksImage: FC = () => {
    const { t } = useTranslation()
    return (
        <div className="no-tasks">
            <img src={t('noTasksImg')} alt={t('noTasksAlt')}/>
        </div>
    )
}

export default NoTasksImage
