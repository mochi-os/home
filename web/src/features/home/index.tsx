// Copyright © 2026 Mochisoft OÜ
// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Mochi, licensed under the GNU AGPL v3 with the
// Mochi Application Interface Exception - see license.txt and license-exception.md.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Plural, Trans, useLingui } from '@lingui/react/macro'
import {
  useQueryWithError,
  EmptyState,
  Main,
  Skeleton,
  RestoreBanner,
  cn,
  isInShell,
  naturalCompare,
  useFormat,
} from '@mochi/web'
import { AlertCircle, AppWindow } from 'lucide-react'
import { iconsQuery, type AppIcon } from '@/lib/queries'
import { unreadOf, useUnreadCounts } from '@/lib/unread'

const maskBorderRadius: Record<string, string> = {
  circle: '50%',
  square: '0',
  rounded: '22%',
  squircle: '28%',
}

// An icon is drawn from the SVG the answer carries, so the page asks for none
// of them; a server from before that sends only the path, loaded from there.
export function iconStyle(
  icon: AppIcon,
  mask?: string,
  background?: string
): { container: CSSProperties; foreground: CSSProperties; className: string } {
  const url = icon.data
    ? `url("${icon.data}")`
    : `url(/${icon.path}/${icon.file})`
  const maskProps = {
    maskImage: url,
    maskSize: 'contain',
    maskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskImage: url,
    WebkitMaskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
  } as CSSProperties
  if (mask && maskBorderRadius[mask]) {
    return {
      container: {
        backgroundColor: background || 'var(--primary)',
        borderRadius: maskBorderRadius[mask],
      },
      foreground: { ...maskProps, backgroundColor: 'white' },
      className: 'adaptive',
    }
  }
  return { container: {}, foreground: maskProps, className: 'default' }
}

// The Android client's latest release: a stable link the release points at
// each new build.
const ANDROID_CLIENT = 'https://packages.mochi-os.org/android/mochi.apk'

/**
 * A link to install the Android client at the foot of the page, on an Android
 * device only; Settings offers it on every browser.
 */
export function AndroidClient() {
  if (!/android/i.test(navigator.userAgent)) return null
  return (
    <p className='text-muted-foreground pt-2 pb-6 text-center text-sm'>
      {/* In a new tab: the shell's sandbox allows popups, so a plain anchor
        is enough, and the phone's browser offers to install what it
        downloads. */}
      <a
        href={ANDROID_CLIENT}
        target='_blank'
        rel='noopener noreferrer'
        className='hover:text-foreground transition-colors'
      >
        <Trans>Android client</Trans>
      </a>
    </p>
  )
}

// Whether an icon's file cannot be drawn, as when its app's web files are not
// built. A mask that fails to load says nothing and paints nothing, so the
// file is asked for as an image too, in the mode a mask loads in, which lets
// the two share one request. An icon the answer carries is never asked for.
function useIconMissing(icon: AppIcon): boolean {
  const source = icon.data ? undefined : `/${icon.path}/${icon.file}`
  const [missing, setMissing] = useState<string>()
  useEffect(() => {
    if (!source) return
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onerror = () => setMissing(source)
    image.src = source
    return () => {
      image.onerror = null
    }
  }, [source])
  return source !== undefined && missing === source
}

// The icon's unread notifications, in the look and size of the avatar's badge.
// Over the icon's upper end corner, growing away from it, so a wide count
// covers no more of the icon than a narrow one.
function UnreadBadge({ unread }: { unread: number }) {
  const { t } = useLingui()
  const { formatNumber } = useFormat()
  // Past 99 the catalogue says where the sign goes.
  const count = formatNumber(Math.min(unread, 99))
  return (
    <span
      className='bg-notification text-notification-foreground absolute start-[60%] top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium'
      aria-hidden='true'
      data-unread
    >
      {unread > 99 ? t`${count}+` : count}
    </span>
  )
}

// The icon is decoration: the visible name labels the link, with how many
// notifications are unread, where any are.
export function Shortcut({
  icon,
  mask,
  background,
  unread = 0,
}: {
  icon: AppIcon
  mask?: string
  background?: string
  unread?: number
}) {
  const style = iconStyle(icon, mask, background)
  const missing = useIconMissing(icon)
  return (
    <a
      href={`/${icon.link}/`}
      className='group focus-visible:ring-ring relative flex w-[var(--cell,5rem)] flex-col items-center gap-2 rounded-xl py-2 outline-none focus-visible:ring-2 sm:w-[var(--cell,8rem)]'
    >
      <div className='relative transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110'>
        {style.className === 'adaptive' ? (
          <div
            className='flex h-16 w-16 items-center justify-center overflow-hidden'
            style={style.container}
          >
            {missing ? (
              <AppWindow className='h-9 w-9 text-white' aria-hidden='true' />
            ) : (
              <div
                className='h-9 w-9'
                style={style.foreground}
                aria-hidden='true'
              />
            )}
          </div>
        ) : (
          <div className='flex h-16 w-16 items-center justify-center'>
            {/* The theme's primary is too dark to see well on a dark page, so
                dark mode draws in the wordmark's lighter shade of it. */}
            {missing ? (
              <AppWindow
                className='text-primary dark:text-primary-light h-11 w-11 opacity-70 transition-opacity duration-300 group-hover:opacity-100'
                aria-hidden='true'
              />
            ) : (
              <div
                className='bg-primary/70 group-hover:bg-primary dark:bg-primary-light/70 dark:group-hover:bg-primary-light h-11 w-11 transition-colors duration-300'
                style={style.foreground}
                aria-hidden='true'
              />
            )}
          </div>
        )}
        {unread > 0 && <UnreadBadge unread={unread} />}
        {icon.highlight && unread === 0 && (
          <span
            className='absolute -top-1 -right-1 flex h-3 w-3'
            aria-hidden='true'
          >
            <span className='bg-primary absolute inline-flex h-full w-full animate-ping rounded-full opacity-75' />
            <span className='bg-primary relative inline-flex h-3 w-3 rounded-full' />
          </span>
        )}
      </div>

      <span
        className='text-foreground group-hover:text-primary dark:group-hover:text-primary-light line-clamp-3 max-w-full text-center text-xs font-medium break-words hyphens-auto transition-colors sm:text-sm'
        title={icon.name}
        data-name
      >
        {icon.name}
      </span>
      {unread > 0 && (
        <span className='sr-only'>
          <Plural
            value={unread}
            one='# unread notification'
            other='# unread notifications'
          />
        </span>
      )}
    </a>
  )
}

// The widest single word among the names, as each name's font draws it: a
// line may break between words and after a hyphen, but nowhere in a word that
// fits. Zero where the browser cannot measure text.
function longest(names: NodeListOf<HTMLElement>): number {
  const context = document.createElement('canvas').getContext?.('2d')
  if (!context) return 0
  let widest = 0
  for (const name of Array.from(names)) {
    const style = getComputedStyle(name)
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    for (const word of (name.textContent ?? '').split(/\s+|(?<=-)/)) {
      widest = Math.max(widest, context.measureText(word).width)
    }
  }
  return widest
}

// Lays its cells out in as few rows as fit, spread evenly across them, the
// block centred and a short last row starting at the left: 19 apps at 1920px
// are rows of 10 and 9, not 9, 9 and 1. Every cell is as wide as the widest
// name on one line as the browser draws it, within limits, so a wide font or a
// long translation fits where it can. A name wider than the limit wraps onto up
// to three lines and its row grows to hold it; its cell then also takes the
// room left at the end of its row, and grows to hold its longest word up to a
// third of a phone's row, so no word that could fit is split. CSS can wrap
// cells but can neither balance the rows nor size them by the names, so all
// of it is measured.
export function Grid({
  count,
  children,
}: {
  count: number
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number>()

  // Every render: the names change with the language.
  useLayoutEffect(() => {
    const grid = ref.current
    const room = grid?.parentElement
    if (!grid || !room) return
    const measure = () => {
      if (count === 0) return
      const root =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 0
      const padding = getComputedStyle(room)
      const available =
        room.clientWidth -
        parseFloat(padding.paddingLeft) -
        parseFloat(padding.paddingRight)
      // Below Tailwind's sm breakpoint, where the cells switch size.
      const phone = window.innerWidth < 640
      const minimum = (phone ? 5 : 8) * root
      const maximum = phone
        ? Math.max(minimum, (available + gap) / 4 - gap)
        : 12 * root
      // A name wraps once it is wider than its cell, so its drawn width says
      // only how wide the cell already is: read each on one line instead.
      const names = grid.querySelectorAll<HTMLElement>('[data-name]')
      const widest = Math.max(
        0,
        ...Array.from(names, (name) => {
          const wrap = name.style.whiteSpace
          name.style.whiteSpace = 'nowrap'
          const width = name.scrollWidth
          name.style.whiteSpace = wrap
          return width
        })
      )
      const base = Math.min(maximum, Math.max(minimum, widest + root / 2))
      // A word wider than its cell breaks mid-word, so the cell grows to hold
      // the widest word, up to a third of the row on a phone.
      const third = phone ? (available + gap) / 3 - gap : maximum
      const sized = Math.max(base, Math.min(third, longest(names) + root / 2))
      const fit = Math.max(1, Math.floor((available + gap) / (sized + gap)))
      // The cells a row holds share out the room it has left, when a name
      // needs it, so a long name takes fewer lines.
      const share = (available + gap) / fit - gap
      const cell = Math.max(sized, Math.min(share, widest + root / 2))
      grid.style.setProperty('--cell', `${cell}px`)
      const columns = Math.ceil(count / Math.ceil(count / fit))
      setWidth(columns * (cell + gap) - gap)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(room)
    // A font still loading, such as the dyslexia one, widens the names later:
    // ready settles once the faces asked for so far are in, and each face that
    // arrives after it, as one the shell carries does, is announced on its own.
    void document.fonts?.ready.then(measure)
    document.fonts?.addEventListener('loadingdone', measure)
    return () => {
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone', measure)
    }
  })

  return (
    <div
      ref={ref}
      className='mx-auto mb-12 flex flex-wrap gap-x-2 gap-y-6'
      style={{ maxWidth: width }}
    >
      {children}
    </div>
  )
}

export function Home() {
  const { t } = useLingui()
  // In the shell the layout keeps 6rem clear at the start of the page for the
  // menu. Keep the same at the end, so the page is centred in the window; a
  // narrower window needs that room for its columns.
  const padding = cn('px-4 py-8 sm:px-6 lg:px-8', isInShell() && 'lg:pe-32')
  const { data, isLoading, ErrorComponent } = useQueryWithError(iconsQuery())
  const unread = useUnreadCounts()

  if (isLoading) {
    return (
      <Main fluid className={padding}>
        {/* Takes the wordmark's room, and none on a phone, which draws none, so
            the icons do not move as they arrive. */}
        <div className='mb-8 hidden text-center sm:block'>
          <Skeleton className='mx-auto h-[54px] w-32' />
        </div>
        <Grid count={12}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className='flex w-[var(--cell,5rem)] flex-col items-center gap-2 py-2 sm:w-[var(--cell,8rem)]'
            >
              <Skeleton className='h-16 w-16 rounded-2xl' />
              <Skeleton className='h-4 w-16 sm:h-5' />
            </div>
          ))}
        </Grid>
      </Main>
    )
  }

  if (ErrorComponent) {
    return (
      <Main fluid className={padding}>
        {ErrorComponent}
      </Main>
    )
  }

  // Consumer-side sort: core's ToLower ordering is accent- and numeric-blind.
  const icons = [...(data?.icons ?? [])].sort((a, b) =>
    naturalCompare(a.name, b.name)
  )

  if (icons.length === 0) {
    return (
      <Main>
        <EmptyState
          icon={AlertCircle}
          title={t`No apps found`}
          description={t`We couldn't find any apps for you. This is unexpected.`}
        />
      </Main>
    )
  }

  return (
    <Main fluid className={padding}>
      <RestoreBanner />

      {/* Hero Section */}
      <div className='mb-8 hidden text-center sm:block'>
        <h1 className='from-primary to-primary-light mx-auto w-fit bg-linear-165 bg-clip-text text-[36px] font-light tracking-[3px] text-transparent'>
          {/* jsx-text-ok: brand wordmark, verbatim in every locale */}
          mochi
        </h1>
      </div>
      <Grid count={icons.length}>
        {icons.map((icon) => (
          <Shortcut
            key={`${icon.id}:${icon.path}:${icon.file}`}
            icon={icon}
            mask={data?.icon_mask}
            background={data?.icon_background}
            unread={unreadOf(unread, icon)}
          />
        ))}
      </Grid>
      <AndroidClient />
    </Main>
  )
}
