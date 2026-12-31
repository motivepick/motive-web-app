import React, { FC } from 'react'
import { useTranslation } from 'react-i18next'

import './TaskListSkeleton.css'

// Title widths and whether a card has a due date line, so the placeholder looks like a real list
const CARDS: ReadonlyArray<readonly [number, boolean]> = [[62, true], [45, false], [70, true], [38, false], [55, true]]

interface Props {
    count?: number
}

/**
 * Placeholder cards of the same size as the real ones, shown while the tasks load. They fade in only if the loading takes
 * a while, so a fast load shows nothing in between and nothing blinks.
 */
const TaskListSkeleton: FC<Props> = ({ count = CARDS.length }) => {
    const { t } = useTranslation()
    return (
        <div className="task-list-skeleton delayed-appear" role="status" aria-label={t('loading')}>
            {CARDS.slice(0, count).map(([width, withDate], i) =>
                <div className="task-container" key={i}>
                    <div className="task">
                        <div className="task-header">
                            <div className="task-check">
                                <span className="skeleton-circle"/>
                            </div>
                            <div className="task-body skeleton-body">
                                <span className="skeleton-line" style={{ width: `${width}%` }}/>
                                {withDate && <span className="skeleton-line skeleton-line-small"/>}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default TaskListSkeleton
