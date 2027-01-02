import { faCircle } from '@fortawesome/free-regular-svg-icons/faCircle'
import { faCircleCheck } from '@fortawesome/free-regular-svg-icons/faCircleCheck'
import Icon from '../../../Icon'
import React, { MouseEventHandler } from 'react'
import { t } from '../../../../i18n'

import './styles.css'

type CheckMarkProps = {
    onToggle: MouseEventHandler;
    toggled: boolean;
}

export const CheckMark: React.FC<CheckMarkProps> = props => {
    const { onToggle, toggled } = props
    return (
        <button className={`btn btn-link ${toggled ? 'complete-circle' : 'incomplete-circle'}`} onClick={onToggle} aria-label={t(toggled ? 'task.reopen' : 'task.close')} style={{ paddingLeft: '9px' }}>
            <Icon icon={toggled ? faCircleCheck : faCircle} size="xl" data-testid="check-mark-icon"/>
        </button>
    )
}
