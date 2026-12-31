import * as React from 'react'
import { render, screen } from '@testing-library/react'
import WithLinks, { shortenUrl } from '../WithLinks'

const shorten = (url: string) => shortenUrl(url, url)

describe('shortenUrl', () => {
    it('keeps whole path segments of a long URL and drops the query', () => {
        expect(shorten('https://teams.microsoft.com/l/message/19:37f9f233bf7147f39c67be8f877570e7@thread.skype/1771405899378?tenantId=72f988bf'))
            .toBe('teams.microsoft.com/l/message/…')
    })

    it('shows a short URL in full, without the scheme, www and trailing slash', () => {
        expect(shorten('https://www.tripadvisor.com/')).toBe('tripadvisor.com')
        expect(shorten('https://example.com/a?b=1')).toBe('example.com/a?b=1')
    })

    it('cuts the first segment when even it does not fit', () => {
        expect(shorten('https://example.com/a-very-long-article-slug-that-goes-on-and-on'))
            .toBe('example.com/a-very-long-article-slug-th…')
    })

    it('decodes percent-encoded characters', () => {
        expect(shorten('https://ru.wikipedia.org/wiki/%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B0')).toBe('ru.wikipedia.org/wiki/Москва')
    })

    it('leaves non-web links untouched', () => {
        expect(shortenUrl('mailto:someone@example.com', 'someone@example.com')).toBe('someone@example.com')
    })
})

describe('WithLinks', () => {
    it('turns a URL into a short link that opens in a new tab', () => {
        const url = 'https://teams.microsoft.com/l/message/19:37f9f233bf7147f39c67be8f877570e7@thread.skype/1771405899378'
        render(<WithLinks>Call {url} today</WithLinks>)
        const link = screen.getByRole('link')
        expect(link).toHaveAttribute('href', url)
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', 'noopener noreferrer')
        expect(link).toHaveTextContent('teams.microsoft.com/l/message/…')
    })

    it('links a bare domain over HTTPS and keeps the text around it', () => {
        const { container } = render(<WithLinks>see example.com/docs first</WithLinks>)
        expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.com/docs')
        expect(container).toHaveTextContent('see example.com/docs first')
    })
})
