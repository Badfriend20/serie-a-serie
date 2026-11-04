self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const url = self.registration.scope
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = windows.find(client => client.url.startsWith(url))
    if (open) await open.focus()
    else await self.clients.openWindow(url)
  })())
})
