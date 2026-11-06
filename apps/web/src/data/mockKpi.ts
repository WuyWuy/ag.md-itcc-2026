import type { Country, Kpi } from '@agmd/shared'

// Invented numbers for the Overview page while GET /api/kpi does not exist yet (T15, Huy). Only lib/kpi.ts uses them,
// only on a 404, and the page then says "Sample data". Each country counts errors only at the checkpoints it runs.
const SAMPLE: Record<Country, Omit<Kpi, 'country'>> = {
  SE: {
    ordersByStatus: { DRAFT: 6, APPROVED: 9, REJECTED: 2, PICKING: 3, PICKED: 11, LOADED: 48 },
    errorsBlockedByCheckpoint: { CP1: 14, CP2: 37, CP3: 3 },
    overrides: 5,
  },
  DK: {
    ordersByStatus: { DRAFT: 3, APPROVED: 21, REJECTED: 1, PICKING: 0, PICKED: 0, LOADED: 0 },
    errorsBlockedByCheckpoint: { CP1: 9, CP2: 0, CP3: 0 },
    overrides: 0,
  },
  NO: {
    ordersByStatus: { DRAFT: 0, APPROVED: 4, REJECTED: 0, PICKING: 2, PICKED: 19, LOADED: 0 },
    errorsBlockedByCheckpoint: { CP1: 0, CP2: 16, CP3: 0 },
    overrides: 2,
  },
}

export const mockKpi = (country: Country): Kpi => ({ country, ...SAMPLE[country] })
