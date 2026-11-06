import { KpiResponse, type Country, type Kpi } from '@agmd/shared'
import { mockKpi } from '../data/mockKpi'
import { api, ApiRequestError } from './api'

export type KpiResult = { source: 'api' | 'sample'; kpi: Kpi }

type Get = (path: string) => Promise<unknown>

/**
 * GET /api/kpi always comes first. A 404 means the endpoint is not built yet, so the page shows sample data and says
 * so. Any other failure is a real problem and stays an error, because a wrong number that looks fine is worse than no
 * number. Once the endpoint answers, the page uses it with no change here.
 */
export async function loadKpi(country: Country, get: Get = (path) => api<unknown>('GET', path)): Promise<KpiResult> {
  let body: unknown
  try {
    body = await get(`/api/kpi?country=${country}`)
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 404) return { source: 'sample', kpi: mockKpi(country) }
    throw err
  }
  const parsed = KpiResponse.safeParse(body)
  if (!parsed.success) throw new ApiRequestError(200, 'INTERNAL', 'GET /api/kpi answered with data that does not match the Kpi schema.')
  return { source: 'api', kpi: parsed.data }
}
