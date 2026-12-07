// Copyright © 2026 Mochisoft OÜ
// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Mochi, licensed under the GNU AGPL v3 with the
// Mochi Application Interface Exception - see license.txt and license-exception.md.
// The query the home page's route loader starts. The loader sits in the app's
// first file, so this file imports only the request helper: the page and its
// hooks load with the page.
import { queryOptions } from '@tanstack/react-query'
import { requestHelpers } from '@mochi/web'

// How long an answer a route's loader asked for counts as fresh, in
// milliseconds. The loader starts the page's query beside the route's code,
// and the page, mounting once that code arrives, takes the answer while it is
// this fresh rather than ask again. Only that long, so the page opened later
// reads its data afresh, as it did before the loader.
export const LOADED_FRESH = 3_000

export interface AppIcon {
  id: string
  path: string
  name: string
  file: string
  link: string
  highlight?: boolean
  // The icon as a data: URL, from a server that sends it.
  data?: string
}

export interface IconsResponse {
  icons: AppIcon[]
  icon_mask?: string
  icon_background?: string
}

// The apps on the home page. Started by its route's loader.
export function iconsQuery() {
  return queryOptions<IconsResponse, Error>({
    queryKey: ['app-icons'],
    queryFn: () => requestHelpers.get<IconsResponse>('-/icons'),
    staleTime: LOADED_FRESH,
  })
}
