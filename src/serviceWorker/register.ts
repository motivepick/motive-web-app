const listeners = new Set<() => void>()

// A new version of the app is installed, a reload shows it
export const onUpdateReady = (listener: () => void): () => void => {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

export const registerServiceWorker = () => {
    if (!('serviceWorker' in navigator)) return
    const { serviceWorker } = navigator
    // The first worker takes the page too, that is not an update
    let updated = !!serviceWorker.controller
    serviceWorker.addEventListener('controllerchange', () => {
        if (updated) listeners.forEach(listener => listener())
        updated = true
    })
    serviceWorker.register('/sw.js').then(registration => {
        // The browser checks for a new version on a page load, an app kept open checks when the user comes back
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') registration.update().catch(() => undefined)
        })
    }).catch(() => undefined)
}
