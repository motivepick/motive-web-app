import React, { Component, PropsWithChildren } from 'react'
import ErrorView from './ErrorView'

/** An error in a page shows the error page instead of a blank screen */
class ErrorBoundary extends Component<PropsWithChildren, { failed: boolean }> {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    render() {
        return this.state.failed ? <ErrorView/> : this.props.children
    }
}

export default ErrorBoundary
