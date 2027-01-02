import * as React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import DropdownNav from '../DropdownNav'

vi.mock('../../../i18n', async importOriginal => ({ ...await importOriginal<object>(), t: (key: string) => key }))

const renderMenu = (onSynchronize = vi.fn()) => render(
    <Router hook={memoryLocation().hook}>
        <DropdownNav onSynchronize={onSynchronize} onLogout={vi.fn()}/>
        <button type="button">Outside</button>
    </Router>
)

const toggle = () => screen.getByRole('button', { name: 'Menu' })
const menu = () => screen.queryByRole('menu')
const flushAnimationFrame = () => act(() => new Promise(resolve => requestAnimationFrame(resolve)))

describe('DropdownNav', () => {
    it('opens and closes with the toggle', () => {
        renderMenu()
        expect(menu()).toBeNull()
        fireEvent.click(toggle())
        expect(menu()).toBeInTheDocument()
        expect(toggle()).toHaveAttribute('aria-expanded', 'true')
        fireEvent.click(toggle())
        expect(menu()).toBeNull()
    })

    it('closes after an item is chosen and runs the item action', () => {
        const onSynchronize = vi.fn()
        renderMenu(onSynchronize)
        fireEvent.click(toggle())
        fireEvent.click(screen.getByRole('menuitem', { name: /synchronize/ }))
        expect(onSynchronize).toHaveBeenCalledOnce()
        expect(menu()).toBeNull()
    })

    it('closes on a click outside', () => {
        renderMenu()
        fireEvent.click(toggle())
        fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }))
        expect(menu()).toBeNull()
    })

    it('closes when the focus moves outside', () => {
        renderMenu()
        fireEvent.click(toggle())
        act(() => screen.getByRole('button', { name: 'Outside' }).focus())
        expect(menu()).toBeNull()
    })

    it('closes on Escape and gives the focus back to the toggle', () => {
        renderMenu()
        fireEvent.click(toggle())
        screen.getAllByRole('menuitem')[1].focus()
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
        expect(menu()).toBeNull()
        expect(toggle()).toHaveFocus()
    })

    it('opens with the arrow keys and moves the focus between the items in a loop', async () => {
        renderMenu()
        fireEvent.keyDown(toggle(), { key: 'ArrowDown' })
        await flushAnimationFrame()
        const items = screen.getAllByRole('menuitem')
        expect(items[0]).toHaveFocus()
        fireEvent.keyDown(items[0], { key: 'ArrowUp' })
        await flushAnimationFrame()
        expect(items[items.length - 1]).toHaveFocus()
        fireEvent.keyDown(items[items.length - 1], { key: 'ArrowDown' })
        await flushAnimationFrame()
        expect(items[0]).toHaveFocus()
    })
})
