import React, { FC } from 'react'
import { t } from '../../i18n'

const Spinner: FC = () => {
    return (
        <div className="text-center delayed-appear" style={{ paddingTop: '150px' }}>
            <div className="spinner-grow text-secondary" role="status">
                <span className="visually-hidden">{t('loading')}</span>
            </div>
        </div>
    )
}

export default Spinner
