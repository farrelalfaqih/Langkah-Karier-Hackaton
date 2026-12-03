export type CatalogueView<T> = { status: 'ready'; data: T } | { status: 'disabled' | 'unavailable'; data: null }

/** Do not query new tables until the catalogue migration has been installed. */
export async function loadCatalogueView<T>(enabled: boolean, load: () => Promise<T>): Promise<CatalogueView<T>> {
  if (!enabled) return { status: 'disabled', data: null }
  try {
    return { status: 'ready', data: await load() }
  } catch {
    console.error('[jobs.catalogue] Catalogue unavailable.')
    return { status: 'unavailable', data: null }
  }
}
