import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'

const Spinner: FC = () => {
    const { t } = useTranslation()
    return (
        <div className="text-center delayed-appear" style={{ paddingTop: '150px' }}>
            <div className="spinner-grow text-secondary" role="status">
                <span className="visually-hidden">{t('loading')}</span>
            </div>
        </div>
    )
}

export default Spinner
