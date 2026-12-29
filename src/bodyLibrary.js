// The portable game embeds the library. The hosted build caches it independently
// of the engine code, while Node tests and the development server import the source.
async function loadBodies() {
  if (globalThis.revlineBodies) return globalThis.revlineBodies
  if (import.meta.env?.DEV) return (await import('./bodyData.json')).default
  if (!import.meta.env?.PROD) return (await import('./bodyData.json', { with: { type: 'json' } })).default
  try {
    const response = await fetch(new URL('./bodyData.json', import.meta.url))
    if (!response.ok) throw new Error('Vehicle data unavailable')
    return await response.json()
  } catch (error) {
    document.querySelector('#library-status').textContent =
      'Vehicle models could not load. Check your connection and reload the page.'
    throw error
  }
}

export default await loadBodies()
