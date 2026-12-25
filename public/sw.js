// The old site kept a copy of itself in the browsers of its visitors, with a service worker
// at this address. This one takes its place, deletes that copy, removes itself and reloads.
// Without this file those visitors stay on the old site, so it has to stay here.
addEventListener('install', () => skipWaiting());

addEventListener('activate', event => event.waitUntil(removeOldSite()));

async function removeOldSite() {
  await clients.claim();
  // My other projects share this address: touch only the caches of the old site.
  for (const name of await caches.keys()) {
    if (name.startsWith('gatsby-plugin-offline')) await caches.delete(name);
  }
  indexedDB.deleteDatabase('keyval-store');
  await registration.unregister();
  for (const page of await clients.matchAll({ type: 'window' })) page.navigate(page.url);
}
