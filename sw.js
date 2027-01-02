/* زبونک آموز — Service Worker آفلاین‌اول (بدون هیچ درخواست خارجی) */
const CACHE_NAME = 'kids-english-v4.8.4';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
  './assets/fonts/Vazirmatn-wght.woff2',
];

/* v3.2: ۸ آهنگ اختصاصی (۱.۷۸ مگابایت) + متن JSON برای کارائوکهٔ ۱۰۰٪ آفلاین.
   هر فایل جدا کش می‌شود تا نبودن/خطای یک فایل هرگز کش بقیه و پوستهٔ اپ را خراب نکند. */
const SONG_ASSETS = [
  './assets/songs/songs.json',
  './assets/songs/colors.mp3',
  './assets/songs/shapes.mp3',
  './assets/songs/animals.mp3',
  './assets/songs/food.mp3',
  './assets/songs/park.mp3',
  './assets/songs/feelings.mp3',
  './assets/songs/home.mp3',
  './assets/songs/numbers.mp3',
  './assets/songs/clothes.mp3',
  './assets/songs/family.mp3',
  './assets/songs/transport.mp3',
  './assets/songs/nature.mp3',
];

/* v3.3: ۸ کلیپ واقعی صدای تشویقی (۹۶.۳ کیلوبایت) + متادیتای JSON — پیش‌کش مجزا مثل آهنگ‌ها. */
const PRAISE_ASSETS = [
  './assets/praise/praise.json',
  './assets/praise/praise-0.mp3',
  './assets/praise/praise-1.mp3',
  './assets/praise/praise-2.mp3',
  './assets/praise/praise-3.mp3',
  './assets/praise/praise-4.mp3',
  './assets/praise/praise-5.mp3',
  './assets/praise/praise-6.mp3',
  './assets/praise/praise-7.mp3',
];

/* v3.9: ۴ افکت صوتی واقعی MP3 (سنتز اورجینال آفلاین، ۲۳ کیلوبایت) — پیش‌کش مجزا مثل آهنگ‌ها و تشویق‌ها. */
const SFX_ASSETS = [
  './assets/sfx/balloon-pop.mp3',
  './assets/sfx/cat-eat.mp3',
  './assets/sfx/world-fanfare.mp3',
  './assets/sfx/match-chime.mp3',
  /* v4.3: صدای واقعی تپ (بعد از پخش آهنگ روی iOS هم واضح) + صدای شاد خرید فروشگاه */
  './assets/sfx/tap.mp3',
  './assets/sfx/shop-buy.mp3',
];

/* v3.6: پک زبان انگلیسی (هستهٔ اپ جدا از محتوای زبانی) — پیش‌کش مجزا مثل آهنگ‌ها و تشویق‌ها. */
const PACK_ASSETS = [
  './assets/packs/en/pack.json',
];

/* v4.4: متادیتای کلیپ‌های صدای Sulafat (نگاشت متن ← MP3). خود MP3ها (صدها کلیپ) عمداً
   پیش‌کش نمی‌شوند تا نصب اولیهٔ PWA سنگین نشود؛ هنگام پخش، اول بار از شبکه گرفته و
   در کش ذخیره می‌شوند و بعد از آن ۱۰۰٪ آفلاین‌اند (APK هم همه را داخل خود دارد). */
const TTS_ASSETS = [
  './assets/tts/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL)
        .catch(() => {})
        .then(() => Promise.all(SONG_ASSETS.map((url) => cache.add(url).catch(() => {}))))
        .then(() => Promise.all(PRAISE_ASSETS.map((url) => cache.add(url).catch(() => {}))))
        .then(() => Promise.all(SFX_ASSETS.map((url) => cache.add(url).catch(() => {}))))
        .then(() => Promise.all(PACK_ASSETS.map((url) => cache.add(url).catch(() => {}))))
        .then(() => Promise.all(TTS_ASSETS.map((url) => cache.add(url).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // فقط مبدأ همین اپ؛ هیچ مبدأ خارجی هرگز کش یا درخواست نمی‌شود
  if (url.origin !== self.location.origin) return;

  // صفحه‌ها: اول شبکه (تازه‌ترین نسخه)، اگر آفلاین بود از کش
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // v4.3: pack.json و songs.json (متن/تایم‌کد) همیشه اول از شبکه تازه می‌شوند تا نسخهٔ کهنهٔ کش‌شده
  // باعث ناهماهنگی متن آهنگ یا تایم‌کدهای کارائوکه نشود؛ آفلاین از کش برمی‌گردند.
  const path = url.pathname;
  if (path.endsWith('/assets/packs/en/pack.json') || path.endsWith('/assets/songs/songs.json') || path.endsWith('/assets/tts/manifest.json')) {
    /* v4.8.1: کلید کش بدون query (?v=) تا با پیش‌کش هم‌کلید باشد؛ جست‌وجوی آفلاین هم query را نادیده می‌گیرد
       تا نخستین بارگذاری آفلاین (با یا بدون ?v=4.8.4) از همان کش بخواند. */
    const cacheKey = url.origin + path;
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((r) => r || caches.match(cacheKey)))
    );
    return;
  }

  // v4.4: کلیپ‌های صدای Sulafat (assets/tts/*.mp3) — کش‌اول با ذخیرهٔ تدریجی هنگام اولین پخش
  if (path.indexOf('/assets/tts/') !== -1 && path.endsWith('.mp3')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
      })
    );
    return;
  }

  // دارایی‌های ثابت (از جمله ۸ آهنگ MP3 و ۸ کلیپ تشویقی MP3): از کش، در پس‌زمینه تازه‌سازی
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          // پاسخ‌های ۲۰۶ (Range) قابل ذخیره در Cache API نیستند؛ فقط ۲۰۰ کامل ذخیره می‌شود
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
