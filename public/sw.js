// Service worker do GymRank: só cuida das notificações (lembretes).
// De propósito, NÃO guarda páginas em cache: o site sempre carrega a versão mais nova.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let aviso = {};
  try { aviso = e.data ? e.data.json() : {}; } catch { aviso = { corpo: e.data?.text() }; }
  const titulo = aviso.titulo || "GymRank";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: aviso.corpo || "",
    icon: "/icon-192.png",
    badge: "/favicon-32.png",
    tag: aviso.tag || "gymrank",
    renotify: true,
    lang: "pt-BR",
    data: { url: aviso.url || "/painel" },
  }));
});

// Ao tocar na notificação: reaproveita uma aba aberta do app ou abre uma nova
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data?.url || "/painel", self.location.origin);
  if (destino.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const abas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const aba of abas) {
      if (new URL(aba.url).origin === self.location.origin && "focus" in aba) {
        await aba.focus();
        if ("navigate" in aba) await aba.navigate(destino.href).catch(() => {});
        return;
      }
    }
    await self.clients.openWindow(destino.href);
  })());
});
