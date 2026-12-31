// Copyright © 2026 Mochisoft OÜ
// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Mochi, licensed under the GNU AGPL v3 with the
// Mochi Application Interface Exception - see license.txt and license-exception.md.
// How many unread notifications each app has, as the shell sends them: the menu
// holds the list, and its shell hands the home page the counts alone.
import { useSyncExternalStore } from 'react'
import { onShellMessage } from '@mochi/web'

type Counts = ReadonlyMap<string, unknown>

let counts: Counts = new Map()
const listeners = new Set<() => void>()

// Heard from the app's first file (main.tsx) on, not from when the page
// mounts: the shell sends the counts as soon as it has answered the app, and
// again only when one changes.
onShellMessage((message) => {
  if (message.type !== 'unread-counts') return
  const sent = (message as { counts?: unknown }).counts
  if (!sent || typeof sent !== 'object') return
  counts = new Map(Object.entries(sent))
  for (const listener of listeners) listener()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The unread count of each app, keyed by ID in the current menu. */
export function useUnreadCounts(): Counts {
  return useSyncExternalStore(subscribe, () => counts)
}

/** One app's unread count: 0 for none, and for anything but a count. */
export function unreadOf(counts: Counts, app: { link: string; id: string }) {
  // Older menus send paths wherever they have one.
  const count = counts.get(app.id) ?? counts.get(app.link)
  return typeof count === 'number' && Number.isInteger(count) && count > 0
    ? count
    : 0
}
