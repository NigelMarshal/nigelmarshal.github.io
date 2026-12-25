// The old site kept a copy of itself in the browsers of its visitors, with a service worker
// at this address. This one takes its place, deletes that copy, removes itself and reloads.
// Without this file those visitors stay on the old site, so it has to stay here.
addEventListener('install', () => skipWaiting());

addEventListener('activate', event => event.waitUntil(removeOldSite()));

async function removeOldSite() {
  await clients.claim();
  // My other projects share this address: touch only the caches and the page of the old site.
  for (const name of await caches.keys()) {
    if (name.startsWith('gatsby-plugin-offline')) await caches.delete(name);
  }
  indexedDB.deleteDatabase('keyval-store');
  await registration.unregister();
  for (const page of await clients.matchAll({ type: 'window' })) {
    const url = new URL(page.url);
    if (url.pathname !== '/') continue;
    // With a #part, navigate() would only scroll.
    url.hash = '';
    // Browsers keep the old page for 10 minutes. It would register this file again, and reload for ever:
    // replace that copy, and reload only when the new page is there.
    const fresh = await fetch(url, { cache: 'reload' });
    if (!(await fresh.text()).includes('___gatsby')) page.navigate(url);
  }
}
