// Service worker mínimo: deixa o app instalável. Não faz cache de propósito,
// para nunca servir dado de saúde/sessão desatualizado nem quebrar o login.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
