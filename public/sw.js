const VERSION = 'v5'
const SHELL_CACHE = `fuel-shell-${VERSION}`
const ASSET_CACHE = `fuel-assets-${VERSION}`
const SHELL_URL = '/'
const NAV_TIMEOUT_MS = 4000

const CACHE_FIRST_PREFIXES = [
  '/_next/image',
  '/meals/',
  '/icon',
  '/app-icon',
  '/apple-icon',
  '/placeholder.svg',
  '/manifest.webmanifest',
]

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell())
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL_CACHE && key !== ASSET_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

// The Cache API stores the decoded body, so keeping Content-Encoding would make
// the browser try to decode it a second time and fail to parse the scripts.
async function cachePut(cache, request, response) {
  const headers = new Headers(response.headers)
  headers.delete('content-encoding')
  headers.delete('content-length')
  const body = await response.blob()
  await cache.put(request, new Response(body, { status: response.status, statusText: response.statusText, headers }))
}

// Cache the document and every script/style it references so the first visit
// is enough to open the app offline.
async function precacheShell() {
  try {
    const response = await fetch(SHELL_URL, { cache: 'reload' })
    if (!response.ok) return
    const shell = await caches.open(SHELL_CACHE)
    await cachePut(shell, SHELL_URL, response.clone())
    const html = await response.text()
    const assets = new Set()
    for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(match[1])
    const assetCache = await caches.open(ASSET_CACHE)
    await Promise.all(
      [...assets].map(async (url) => {
        try {
          const asset = await fetch(url)
          if (asset.ok) await cachePut(assetCache, url, asset)
        } catch {
          // A single missing asset should not fail the whole install.
        }
      }),
    )
    try {
      const rsc = await fetch(`${SHELL_URL}?_rsc=offline`, { headers: { RSC: '1' } })
      if (rsc.ok) await cachePut(shell, `${SHELL_URL}?_rsc=offline`, rsc)
    } catch {
      // The router payload is a dev-time extra; the shell still works without it.
    }
  } catch {
    // Installed while offline: the fetch handler fills the cache on the next online visit.
  }
}

async function networkFirstShell(request) {
  const cache = await caches.open(SHELL_CACHE)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), NAV_TIMEOUT_MS)
  try {
    const response = await fetch(request, { signal: controller.signal })
    if (response.ok) await cachePut(cache, SHELL_URL, response.clone())
    return response
  } catch {
    const cached = (await cache.match(SHELL_URL)) || (await cache.match(request))
    if (cached) return cached
    return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
  } finally {
    clearTimeout(timer)
  }
}

// Network first so a dev rebuild or a new deploy is never served stale,
// with the cache as the offline fallback.
async function networkFirstAsset(request) {
  const cache = await caches.open(ASSET_CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) await cachePut(cache, request, response.clone())
    return response
  } catch {
    const cached = await cache.match(request)
    if (cached) return cached
    return new Response('', { status: 504 })
  }
}

// Next.js fetches the RSC payload for the current route on load; caching it
// keeps hydration from falling back to a full navigation while offline.
async function networkFirstRsc(request) {
  const cache = await caches.open(SHELL_CACHE)
  const key = `${new URL(request.url).pathname}?_rsc=offline`
  try {
    const response = await fetch(request)
    if (response.ok) await cachePut(cache, key, response.clone())
    return response
  } catch {
    const cached = await cache.match(key)
    if (cached) return cached
    return new Response('', { status: 504 })
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (response.ok) await cachePut(cache, request, response.clone())
    return response
  } catch {
    return new Response('', { status: 504 })
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(request))
    return
  }

  if (url.searchParams.has('_rsc') || request.headers.get('RSC') === '1') {
    event.respondWith(networkFirstRsc(request))
    return
  }

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(networkFirstAsset(request))
    return
  }

  if (CACHE_FIRST_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(cacheFirst(request))
  }
})

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = {}
  }
  const title = payload.title || 'Fuel'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || '',
      icon: '/app-icon.png',
      badge: '/app-icon.png',
      tag: payload.tag || 'fuel',
      data: { url: payload.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(url)
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
