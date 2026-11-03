import { catalogSe, type AiRunInfo, type Country, type LineFlag, type MatchCandidate, type Order, type OrderLine, type Product } from '@agmd/shared'

// Demo data for building screens before the API exists. Every product, person, address and order is invented.
// Products come from the shared SE catalog (catalogSe), which is invented too.

export type SourceMessage =
  | { kind: 'sms'; from: string; sentAt: string; body: string }
  | { kind: 'email'; from: string; subject: string; sentAt: string; body: string }
  | { kind: 'photo'; from: string; sentAt: string; url: string; fileName: string }
  | { kind: 'structured'; system: 'Webshop' | 'EDI' }

/** What the AI proposed for one line. The API stores this in OrderLine.aiValue. */
export type LineAi = {
  description: string
  candidates: MatchCandidate[]
  matchedSku: string | null
}

/** What a person changed. The API stores this in OrderLine.humanValue. */
export type LineHuman = { sku: string | null; qty: number | null; by: string; at: string }

export type DemoOrder = Order & {
  source: SourceMessage
  ai: AiRunInfo | null
  rejectReason?: string
}

export const DEPOTS: Record<Country, string> = {
  SE: 'Stockholm Nord',
  DK: 'Køge',
  NO: 'Drammen',
}

// Same products, SKUs and EANs as the API seed, so demo orders match what the backend returns and what gets printed for picking.
export const CATALOG: Product[] = catalogSe.map((p) => ({ id: `prod_${p.sku}`, ...p }))

export const productBySku = (sku: string | null) => CATALOG.find((p) => p.sku === sku) ?? null

let lineSeq = 0

function line(
  lineNo: number,
  rawText: string,
  sku: string | null,
  qty: number | null,
  flags: LineFlag[] = [],
  candidates: MatchCandidate[] = [],
): OrderLine {
  const product = productBySku(sku)
  const ai: LineAi = {
    description: rawText,
    candidates: candidates.length ? candidates : product ? [{ sku: product.sku, nameSv: product.nameSv, score: 0.9 }] : [],
    matchedSku: sku,
  }
  return {
    id: `line_${++lineSeq}`,
    lineNo,
    rawText,
    product,
    qty,
    unit: product?.unit ?? null,
    flags,
    needsReview: flags.length > 0,
    aiValue: ai,
    humanValue: null,
    pickedQty: 0,
  }
}

const aiRun = (latencyMs: number): AiRunInfo => ({
  promptVersion: 'cp1-extract@v1',
  model: 'demo (no AI connected)',
  latencyMs,
  inputHash: 'demo',
  replayed: false,
})

export function seedOrders(): DemoOrder[] {
  return [
    {
      id: 'ord_1042',
      country: 'SE',
      depot: DEPOTS.SE,
      channel: 'TEXT',
      status: 'DRAFT',
      customerRef: 'Erik Sandberg, Byggfirma Exempel AB',
      deliveryDate: '2026-11-04',
      deliveryAddress: null,
      sourceFileUrl: null,
      flags: ['MISSING_DELIVERY_ADDRESS'],
      createdAt: '2026-11-03T06:42:00.000Z',
      updatedAt: '2026-11-03T06:42:00.000Z',
      source: {
        kind: 'sms',
        from: 'Erik Sandberg',
        sentAt: '2026-11-03T06:41:00.000Z',
        body: 'Hej! Till bygget i Hammarby imorgon:\n20 säckar cement\nskruv 4,2x55 2 pkt\ngips 13 30 st\nfogskum 6 st\nMvh Erik',
      },
      ai: aiRun(1840),
      lines: [
        line(1, '20 säckar cement', 'CEM-25', 20, [], [
          { sku: 'CEM-25', nameSv: 'Cement 25 kg', score: 0.92 },
          { sku: 'CEM-SNABB-25', nameSv: 'Snabbcement 25 kg', score: 0.61 },
        ]),
        line(2, 'skruv 4,2x55 2 pkt', null, 2, ['AMBIGUOUS_MATCH'], [
          { sku: 'SKR-42-55-200', nameSv: 'Träskruv 4,2x55 200 st', score: 0.74 },
          { sku: 'SKR-42-55-500', nameSv: 'Träskruv 4,2x55 500 st', score: 0.72 },
        ]),
        line(3, 'gips 13 30 st', 'GIPS-STD-13-1200', 30),
        line(4, 'fogskum 6 st', 'FOG-PU-750', 6),
      ],
    },
    {
      id: 'ord_1041',
      country: 'SE',
      depot: DEPOTS.SE,
      channel: 'TEXT',
      status: 'DRAFT',
      customerRef: 'Sara Lind, Lind Bygg AB',
      deliveryDate: '2026-11-12',
      deliveryAddress: 'Ekvägen 14, Solna',
      sourceFileUrl: null,
      flags: [],
      createdAt: '2026-11-03T05:58:00.000Z',
      updatedAt: '2026-11-03T05:58:00.000Z',
      source: {
        kind: 'email',
        from: 'Sara Lind <sara@lindbygg.example>',
        subject: 'Beställning v.46',
        sentAt: '2026-11-03T05:57:00.000Z',
        body: 'Hej,\n\nVi behöver följande till Solna-projektet, leverans torsdag 12/11:\n\nRegel 45x95, ?? st\nByggplast 0,2 2 rullar\nGaffatejp 4 rullar\n\nAdress: Ekvägen 14, Solna\n\nMed vänliga hälsningar\nSara Lind\nLind Bygg AB',
      },
      ai: aiRun(2210),
      lines: [
        line(1, 'Regel 45x95, ?? st', 'REG-45-95-3600', null, ['ILLEGIBLE']),
        line(2, 'Byggplast 0,2 2 rullar', 'FOL-PLAST-02', 2),
        line(3, 'Gaffatejp 4 rullar', 'TEJ-VAV-50', 4),
      ],
    },
    {
      id: 'ord_1040',
      country: 'SE',
      depot: DEPOTS.SE,
      channel: 'TEXT',
      status: 'DRAFT',
      customerRef: 'Mikael Berg, Berg Tak & Fasad',
      deliveryDate: '2026-11-06',
      deliveryAddress: 'Tallvägen 3, Nacka',
      sourceFileUrl: null,
      flags: [],
      createdAt: '2026-11-03T05:31:00.000Z',
      updatedAt: '2026-11-03T05:31:00.000Z',
      source: {
        kind: 'sms',
        from: 'Mikael Berg',
        sentAt: '2026-11-03T05:30:00.000Z',
        body: 'Morgon! Kan ni skicka 10 rullar takpapp YAP och 2 pkt dyckert 75 till Tallvägen 3, Nacka på fredag? /Mikael',
      },
      ai: aiRun(1320),
      lines: [line(1, '10 rullar takpapp YAP', 'TAK-PAPP-UND-15', 10), line(2, '2 pkt dyckert 75', 'SPI-28-75-1', 2)],
    },
    {
      id: 'ord_1039',
      country: 'SE',
      depot: DEPOTS.SE,
      channel: 'WEBSHOP',
      status: 'APPROVED',
      customerRef: 'Bygg & Montage Nord AB',
      deliveryDate: '2026-11-05',
      deliveryAddress: 'Industrivägen 22, Täby',
      sourceFileUrl: null,
      flags: [],
      createdAt: '2026-11-02T15:20:00.000Z',
      updatedAt: '2026-11-02T15:20:00.000Z',
      source: { kind: 'structured', system: 'Webshop' },
      ai: null,
      lines: [
        line(1, 'BRK-MUR-25 x 40', 'BRK-MUR-25', 40),
        line(2, 'CEM-25 x 12', 'CEM-25', 12),
        line(3, 'TEJ-VAV-50 x 6', 'TEJ-VAV-50', 6),
      ],
    },
    {
      id: 'ord_1038',
      country: 'SE',
      depot: DEPOTS.SE,
      channel: 'EDI',
      status: 'PICKING',
      customerRef: 'Nordbygg Entreprenad AB',
      deliveryDate: '2026-11-04',
      deliveryAddress: 'Hamnvägen 8, Lidingö',
      sourceFileUrl: null,
      flags: [],
      createdAt: '2026-11-02T13:05:00.000Z',
      updatedAt: '2026-11-02T13:05:00.000Z',
      source: { kind: 'structured', system: 'EDI' },
      ai: null,
      lines: [line(1, 'SKR-42-55-500 x 10', 'SKR-42-55-500', 10), line(2, 'FOG-PU-750 x 24', 'FOG-PU-750', 24)],
    },
    {
      id: 'ord_1037',
      country: 'SE',
      depot: DEPOTS.SE,
      channel: 'TEXT',
      status: 'REJECTED',
      customerRef: 'Anders Persson',
      deliveryDate: null,
      deliveryAddress: null,
      sourceFileUrl: null,
      flags: [],
      createdAt: '2026-11-02T10:12:00.000Z',
      updatedAt: '2026-11-02T10:40:00.000Z',
      rejectReason: 'Same order as 1036, sent twice.',
      source: {
        kind: 'sms',
        from: 'Anders Persson',
        sentAt: '2026-11-02T10:11:00.000Z',
        body: 'Hej igen, 8 säckar murbruk till lördag tack',
      },
      ai: aiRun(990),
      lines: [line(1, '8 säckar murbruk', 'BRK-MUR-25', 8)],
    },
    {
      id: 'ord_2011',
      country: 'DK',
      depot: DEPOTS.DK,
      channel: 'TEXT',
      status: 'DRAFT',
      customerRef: 'Mette Hansen, Hansen Byg ApS',
      deliveryDate: '2026-11-05',
      deliveryAddress: 'Strandvejen 40, Køge',
      sourceFileUrl: null,
      flags: [],
      createdAt: '2026-11-03T07:05:00.000Z',
      updatedAt: '2026-11-03T07:05:00.000Z',
      source: {
        kind: 'email',
        from: 'Mette Hansen <mette@hansenbyg.example>',
        subject: 'Bestilling',
        sentAt: '2026-11-03T07:04:00.000Z',
        body: 'Hej,\n\nVi skal bruge 50 sække cement og 3 ruller gaffatape til Strandvejen 40, Køge, torsdag.\n\nVenlig hilsen\nMette',
      },
      ai: aiRun(1650),
      lines: [line(1, '50 sække cement', 'CEM-25', 50), line(2, '3 ruller gaffatape', 'TEJ-VAV-50', 3)],
    },
  ]
}

/** Lines a just-dropped message gets until the API reads it for real. */
export function demoDraftLines(): OrderLine[] {
  return [
    line(1, '20 säckar cement', 'CEM-25', 20),
    line(2, 'skruv 4,2x55 2 pkt', null, 2, ['AMBIGUOUS_MATCH'], [
      { sku: 'SKR-42-55-200', nameSv: 'Träskruv 4,2x55 200 st', score: 0.74 },
      { sku: 'SKR-42-55-500', nameSv: 'Träskruv 4,2x55 500 st', score: 0.72 },
    ]),
  ]
}

export const lineAi = (l: OrderLine) => l.aiValue as LineAi | null
export const lineHuman = (l: OrderLine) => l.humanValue as LineHuman | null
