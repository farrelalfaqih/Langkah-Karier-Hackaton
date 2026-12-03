import 'server-only'
import { db } from '@/db'
import { loadCatalogueView } from '../lib/catalogue-view'
import { createJobCatalogue, type JobSearch } from '../services/job-catalogue.service'

export function getJobCatalogueView(input: JobSearch) {
  return loadCatalogueView(process.env.JOBS_CATALOGUE_ENABLED === 'true', () => createJobCatalogue(db).list(input))
}

export function getJobDetailView(id: string) {
  return loadCatalogueView(process.env.JOBS_CATALOGUE_ENABLED === 'true', () => createJobCatalogue(db).detail(id))
}
