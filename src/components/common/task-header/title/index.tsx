import React, { PropsWithChildren, useContext } from 'react'
import './styles.css'
import WithLinks from '../../WithLinks'
import { highlight, HighlightContext } from '../../../../search/Highlight'

type TitleProps = {
    dimmedStyle: boolean;
}

const DimmedTitle: React.FC<PropsWithChildren<unknown>> = ({ children }) =>
    <div className={'dimmed'}>
        {<del><WithLinks>{children}</WithLinks></del>}
    </div>

const RegularTitle: React.FC<PropsWithChildren<unknown>> = ({ children }) =>
    <div>
        {<WithLinks>{children}</WithLinks>}
    </div>

export const Title: React.FC<PropsWithChildren<TitleProps>> = props => {
    const { dimmedStyle = false } = props
    const words = useContext(HighlightContext)
    // Linkify finds the links around the marks too, a link is split only by a word found in it
    const children = typeof props.children === 'string' ? highlight(props.children, words) : props.children
    return dimmedStyle ? <DimmedTitle>{children}</DimmedTitle> : <RegularTitle>{children}</RegularTitle>
}
