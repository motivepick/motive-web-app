import React, { FC, SVGProps } from 'react'
import type { IconDefinition } from '@fortawesome/fontawesome-common-types'
import './Icon.css'

interface Props extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
    icon: IconDefinition
    size?: 'xl'
}

// Draws a Font Awesome icon without the Font Awesome runtime, which is much larger than the few icons the app uses
const Icon: FC<Props> = ({ icon: { icon: [width, height, , , path] }, size, className, ...props }) =>
    <svg
        className={['icon', size && `icon-${size}`, className].filter(Boolean).join(' ')}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        {...props}
    >
        {(Array.isArray(path) ? path : [path]).map(d => <path key={d} fill="currentColor" d={d}/>)}
    </svg>

export default Icon
