/**
 * TinyDo Service Worker（只用于 Web 版；Electron / Capacitor 原生壳不注册）
 *
 * 目标：加到 iOS 主屏后，断网也能打开壳、不白屏。
 * - 导航请求（打开页面）：网络优先，失败回退缓存的 index.html —— 保证发新版能立刻拿到新入口
 * - 带 hash 的静态资源：缓存优先（文件名带 hash，内容不会变）
 * - /qiniu-* 与 /tts-edge 是同步/朗读的反代路径，一律不缓存，直接走网络
 *
 * 版本号由 scripts/postbuild.js 在构建时替换成「版本 + 构建时间」，
 * 每次部署都会换一个 cache 名，activate 时清掉旧缓存。
 */
const VERSION = '__SW_VERSION__'
const CACHE = `tinydo-${VERSION}`

// 相对 SW 自身位置（兼容部署在子路径下）
const SHELL = [
  '',
  'index.html',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.ico',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'sql-wasm.wasm',
]

function shellUrls() {
  return SHELL.map((p) => new URL(p, self.registration.scope).href)
}

function indexUrl() {
  return new URL('index.html', self.registration.scope).href
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(shellUrls()))
      .catch((err) => {
        // 单个文件缺失（比如旧版本没有某个图标）不该让整个 SW 装不上
        console.warn('[SW] precache 部分失败:', err)
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  let url
  try {
    url = new URL(req.url)
  } catch {
    return
  }
  if (url.origin !== self.location.origin) return
  if (url.pathname.indexOf('/qiniu-') !== -1) return
  if (url.pathname.indexOf('/tts-edge') !== -1) return

  // 页面导航：网络优先，离线回退
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req)
          const cache = await caches.open(CACHE)
          cache.put(indexUrl(), fresh.clone())
          return fresh
        } catch {
          const cache = await caches.open(CACHE)
          const cached = (await cache.match(indexUrl())) || (await cache.match(new URL('', self.registration.scope).href))
          return cached || Response.error()
        }
      })(),
    )
    return
  }

  // 静态资源：缓存优先
  event.respondWith(
    (async () => {
      const cached = await caches.match(req)
      if (cached) return cached
      try {
        const fresh = await fetch(req)
        if (fresh.ok && fresh.type === 'basic') {
          const cache = await caches.open(CACHE)
          cache.put(req, fresh.clone())
        }
        return fresh
      } catch {
        return Response.error()
      }
    })(),
  )
})
