// Copyright © 2026 Mochisoft OÜ
// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Mochi, licensed under the GNU AGPL v3 with the
// Mochi Application Interface Exception - see license.txt and license-exception.md.
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { unreadOf, useUnreadCounts } from './unread'

// A message as the shell sends it: in a test the page is its own parent.
function post(data: unknown, source: Window | null = window) {
  window.dispatchEvent(
    new MessageEvent('message', {
      data,
      source,
      origin: window.location.origin,
    })
  )
}

const wikis = { link: 'wikis', id: 'w' }

describe('unread counts', () => {
  it('keeps counts that came before the page, and follows each change', () => {
    post({ type: 'unread-counts', counts: { wikis: 3 } })
    const { result } = renderHook(() => useUnreadCounts())
    expect(unreadOf(result.current, wikis)).toBe(3)
    act(() => post({ type: 'unread-counts', counts: {} }))
    expect(unreadOf(result.current, wikis)).toBe(0)
  })

  it('takes counts from the shell alone', () => {
    const { result } = renderHook(() => useUnreadCounts())
    act(() => post({ type: 'unread-counts', counts: { wikis: 9 } }, null))
    expect(unreadOf(result.current, wikis)).toBe(0)
  })

  it('takes a count by app ID when a legacy path is also present', () => {
    expect(
      unreadOf(
        new Map([
          ['w', 3],
          ['wikis', 1],
        ]),
        wikis
      )
    ).toBe(3)
  })

  it('reads an app without a path by its id, and nothing but a count', () => {
    expect(unreadOf(new Map([['w', 2]]), wikis)).toBe(2)
    for (const value of [-1, 1.5, '4', null]) {
      expect(unreadOf(new Map([['wikis', value]]), wikis)).toBe(0)
    }
  })
})
