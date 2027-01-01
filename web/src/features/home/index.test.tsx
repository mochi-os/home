// Copyright © 2026 Mochisoft OÜ
// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Mochi, licensed under the GNU AGPL v3 with the
// Mochi Application Interface Exception - see license.txt and license-exception.md.
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AndroidClient, Grid, Home, Shortcut, iconStyle } from './index'

const answer = vi.hoisted(() => ({ loading: false }))

// The home page as the server answers it: one app, and no restore to offer.
vi.mock('@mochi/web', async (original) => ({
  ...(await original<typeof import('@mochi/web')>()),
  useQueryWithError: () => ({
    data: { icons: [chat] },
    isLoading: answer.loading,
    ErrorComponent: null,
  }),
  RestoreBanner: () => null,
}))

const chat = {
  id: 'chat',
  path: 'chat',
  name: 'Chat',
  file: 'images/icon.svg',
  link: 'chat',
}

afterEach(cleanup)

describe('AndroidClient', () => {
  // The provider renders nothing until a locale is active.
  beforeEach(() => i18n.loadAndActivate({ locale: 'en', messages: {} }))
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function on(agent: string) {
    vi.spyOn(Navigator.prototype, 'userAgent', 'get').mockReturnValue(agent)
    render(
      <I18nProvider i18n={i18n}>
        <AndroidClient />
      </I18nProvider>
    )
  }

  it('links to the Android client on an Android device', () => {
    on(
      'Mozilla/5.0 (Linux; Android 16; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36'
    )
    const link = screen.getByRole('link', { name: 'Android client' })
    expect(link.getAttribute('href')).toBe(
      'https://packages.mochi-os.org/android/mochi.apk'
    )
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it('sits at the foot of the home page', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    vi.spyOn(Navigator.prototype, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 16; Pixel 7) Mobile'
    )
    render(
      <I18nProvider i18n={i18n}>
        <Home />
      </I18nProvider>
    )
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Chat',
      'Android client',
    ])
  })

  it('offers nothing on any other device', () => {
    on(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36'
    )
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('Home', () => {
  beforeEach(() => {
    i18n.loadAndActivate({ locale: 'en', messages: {} })
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
  })
  afterEach(() => {
    answer.loading = false
    vi.unstubAllGlobals()
  })

  // What sits above the grid: the wordmark, or its placeholder while loading.
  function above(loading: boolean) {
    answer.loading = loading
    const { container } = render(
      <I18nProvider i18n={i18n}>
        <Home />
      </I18nProvider>
    )
    const block = container.querySelector('main')?.firstElementChild
    cleanup()
    return block?.className
  }

  it('keeps only one loading indicator until the app layout is known', () => {
    answer.loading = true
    const tree = () => (
      <I18nProvider i18n={i18n}>
        <Home />
      </I18nProvider>
    )
    const { container, rerender } = render(tree())
    // The wordmark and one general placeholder occupy the loading view.
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2)
    expect(screen.queryByRole('link', { name: 'Chat' })).toBeNull()
    answer.loading = false
    rerender(tree())
    expect(screen.getByRole('link', { name: 'Chat' })).toBeTruthy()
  })

  it('keeps the same room above the icons while loading, so they do not jump', () => {
    expect(above(true)).toContain('hidden')
    expect(above(true)).toBe(above(false))
  })
})

describe('Shortcut', () => {
  it('names its link by the app name once', () => {
    render(<Shortcut icon={chat} />)
    expect(screen.getByRole('link', { name: 'Chat' })).toBeTruthy()
  })

  it('names its link once when the theme draws the icon on a tile', () => {
    render(<Shortcut icon={chat} mask='rounded' background='#3366cc' />)
    expect(screen.getByRole('link', { name: 'Chat' })).toBeTruthy()
  })
})

describe('Shortcut icon', () => {
  // jsdom loads no images, so each one asked for is kept to fail by hand.
  let asked: { src: string; onerror: (() => void) | null }[] = []

  beforeEach(() => {
    asked = []
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        onerror: (() => void) | null = null
        constructor() {
          asked.push(this)
        }
      }
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it.each([undefined, 'rounded'])(
    'draws a stand-in for an icon whose file is missing (mask %s)',
    (mask) => {
      const { container } = render(<Shortcut icon={chat} mask={mask} />)
      expect(container.querySelector('svg')).toBeNull()
      expect(asked.map((image) => image.src)).toEqual(['/chat/images/icon.svg'])
      act(() => asked[0].onerror?.())
      expect(container.querySelector('svg')).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Chat' })).toBeTruthy()
    }
  )

  it('asks for no file when the answer carries the icon', () => {
    render(
      <Shortcut
        icon={{ ...chat, data: 'data:image/svg+xml;base64,PHN2Zy8+' }}
      />
    )
    expect(asked).toEqual([])
  })
})

describe('Shortcut unread', () => {
  beforeEach(() => i18n.loadAndActivate({ locale: 'en', messages: {} }))

  function shown(unread: number, highlight = false) {
    const { container } = render(
      <I18nProvider i18n={i18n}>
        <Shortcut icon={{ ...chat, highlight }} unread={unread} />
      </I18nProvider>
    )
    return container
  }

  it('draws no badge with nothing unread', () => {
    expect(shown(0).querySelector('[data-unread]')).toBeNull()
    expect(screen.getByRole('link', { name: 'Chat' })).toBeTruthy()
  })

  it('draws the count and says it in the name of the link', () => {
    expect(shown(3).querySelector('[data-unread]')?.textContent).toBe('3')
    expect(screen.getByRole('link').textContent).toContain('Chat')
    expect(screen.getByRole('link').textContent).toContain(
      '3 unread notifications'
    )
  })

  it('stops at 99', () => {
    expect(shown(150).querySelector('[data-unread]')?.textContent).toBe('99+')
  })

  it('takes the place of the highlight dot', () => {
    expect(shown(0, true).querySelector('.animate-ping')).toBeTruthy()
    cleanup()
    expect(shown(2, true).querySelector('.animate-ping')).toBeNull()
  })
})

describe('iconStyle', () => {
  const data = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='

  it('draws an icon from the SVG the answer carries, asking for no file', () => {
    for (const style of [
      iconStyle({ ...chat, data }),
      iconStyle({ ...chat, data }, 'rounded', '#3366cc'),
    ]) {
      expect(style.foreground.maskImage).toBe(`url("${data}")`)
      expect(style.foreground.WebkitMaskImage).toBe(`url("${data}")`)
    }
  })

  it("loads the icon from its path when the answer carries no SVG, as an older server's does", () => {
    expect(iconStyle(chat).foreground.maskImage).toBe(
      'url(/chat/images/icon.svg)'
    )
  })
})

describe('Shortcut label', () => {
  it('wraps a long name over up to three lines rather than cutting it short', () => {
    const name = 'Pubblikatur tal-Applikazzjonijiet'
    render(<Shortcut icon={{ ...chat, name }} />)
    const label = screen.getByText(name)
    expect(label.className).toContain('line-clamp-3')
    expect(label.className).toContain('hyphens-auto')
    expect(label.className).not.toContain('truncate')
    expect(label.getAttribute('title')).toBe(name)
  })
})

describe('Grid', () => {
  // jsdom lays nothing out and draws no text, so give each name a width on one
  // line (data-width, else 300px), 60px once it wraps inside its cell, and
  // each word 10px a letter. The room around the grid is `room` wide.
  let room = 0

  beforeEach(() => {
    room = 0
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.style.whiteSpace !== 'nowrap') return 60
        return Number(this.dataset.width ?? 300)
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => room,
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        ({
          font: '',
          measureText: (text: string) => ({ width: text.length * 10 }),
        }) as unknown as CanvasRenderingContext2D
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    })
  })

  // The cell width the grid settles on for these names, each [text, width on
  // one line], in a window `viewport` wide.
  function cell(names: [string, number][], viewport = 1024) {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: viewport,
    })
    render(
      <div style={{ padding: 0 }}>
        <Grid count={names.length}>
          {names.map(([text, width]) => (
            <span key={text} data-name data-width={width}>
              {text}
            </span>
          ))}
        </Grid>
      </div>
    )
    const grid = document.querySelector('[data-name]')?.parentElement
    return parseFloat(grid?.style.getPropertyValue('--cell') ?? '')
  }

  it('sizes cells by each name on one line, not by how it wraps', () => {
    // 300px plus half a rem, held to the 12rem a cell may grow to.
    expect(cell([['Long', 300]])).toBe(192)
  })

  it('leaves a name its own wrap setting once measured', () => {
    cell([['Long', 300]])
    expect(screen.getByText('Long').style.whiteSpace).toBe('')
  })

  it('keeps short names on a phone at the smallest cell', () => {
    room = 343
    expect(
      cell(
        [
          ['Chat', 40],
          ['Feeds', 50],
        ],
        390
      )
    ).toBe(80)
  })

  it('grows a cell to hold its longest word, up to a third of a phone row', () => {
    room = 343
    // 'Applikazzjonijiet' is 170px: wider than a quarter of the row, so the
    // cells take a third each rather than split the word.
    expect(cell([['Pubblikatur tal-Applikazzjonijiet', 330]], 390)).toBeCloseTo(
      343 / 3
    )
  })

  // In the shell a face arrives after ready has settled on its placeholder,
  // and is announced when it does.
  it('measures again when a font arrives late', () => {
    const fonts = Object.assign(new EventTarget(), {
      ready: new Promise(() => {}),
    })
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: fonts,
    })
    try {
      // 100px plus half a rem is under the 8rem a cell starts from.
      expect(cell([['Long', 100]])).toBe(128)
      screen.getByText('Long').dataset.width = '150'
      act(() => {
        fonts.dispatchEvent(new Event('loadingdone'))
      })
      const grid = screen.getByText('Long').parentElement
      expect(parseFloat(grid?.style.getPropertyValue('--cell') ?? '')).toBe(158)
    } finally {
      delete (document as { fonts?: unknown }).fonts
    }
  })

  it('shares the room a phone row leaves among cells whose names wrap', () => {
    room = 310
    // A quarter of 310px is under the 80px minimum, so three cells fit and
    // the 70px over goes to the cells rather than to the margin.
    expect(cell([['Trình phát hành ứng dụng', 240]], 390)).toBeCloseTo(310 / 3)
  })
})
