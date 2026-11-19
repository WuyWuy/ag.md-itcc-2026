// Demo orders for the Inbox/Review screens (moved here from apps/web/src/data/demo.ts).
// Run from repo root: npm run db:seed:demo   Safe to run again: the demo orders (ord_10xx/ord_20xx)
// are deleted and created fresh, other orders are not touched. Needs the catalog first (npm run db:seed).
// Every person, company, address and message here is invented.
import "dotenv/config";
import { Prisma, PrismaClient, type Country, type LineFlag, type OrderChannel, type OrderStatus } from "@prisma/client";
import type { LineAiValue, MatchCandidate, SourceMessage } from "@agmd/shared";

const prisma = new PrismaClient();

const DEPOTS: Record<Country, string> = { SE: "Stockholm Nord", DK: "Køge", NO: "Drammen" };

type DemoLine = { raw: string; sku: string | null; qty: number | null; flags?: LineFlag[]; candidates?: MatchCandidate[] };
type DemoOrder = {
  id: string;
  country: Country;
  channel: OrderChannel;
  status: OrderStatus;
  customerRef: string;
  deliveryDate: string | null;
  deliveryTime?: [from: string | null, to: string | null]; // requested window, depot-local "HH:mm"
  deliveryAddress: string | null;
  createdAt: string;
  rejectReason?: string;
  source: SourceMessage;
  aiLatencyMs: number | null; // null = no AI used (webshop/EDI)
  lines: DemoLine[];
};

const orders: DemoOrder[] = [
  {
    id: "ord_1042", country: "SE", channel: "TEXT", status: "DRAFT",
    customerRef: "Erik Sandberg, Byggfirma Exempel AB", deliveryDate: "2026-11-04", deliveryAddress: null,
    createdAt: "2026-11-03T06:42:00.000Z", aiLatencyMs: 1840,
    source: { kind: "sms", from: "Erik Sandberg", sentAt: "2026-11-03T06:41:00.000Z",
      body: "Hej! Till bygget i Hammarby imorgon:\n20 säckar cement\nskruv 4,2x55 2 pkt\ngips 13 30 st\nfogskum 6 st\nMvh Erik" },
    lines: [
      { raw: "20 säckar cement", sku: "CEM-25", qty: 20, candidates: [
        { sku: "CEM-25", nameSv: "Cement 25 kg", score: 0.92 },
        { sku: "CEM-SNABB-25", nameSv: "Snabbcement 25 kg", score: 0.61 } ] },
      { raw: "skruv 4,2x55 2 pkt", sku: null, qty: 2, flags: ["AMBIGUOUS_MATCH"], candidates: [
        { sku: "SKR-42-55-200", nameSv: "Träskruv 4,2x55 200 st", score: 0.74 },
        { sku: "SKR-42-55-500", nameSv: "Träskruv 4,2x55 500 st", score: 0.72 } ] },
      { raw: "gips 13 30 st", sku: "GIPS-STD-13-1200", qty: 30 },
      { raw: "fogskum 6 st", sku: "FOG-PU-750", qty: 6 },
    ],
  },
  {
    id: "ord_1041", country: "SE", channel: "TEXT", status: "DRAFT",
    customerRef: "Sara Lind, Lind Bygg AB", deliveryDate: "2026-11-12", deliveryTime: [null, "09:00"], deliveryAddress: "Ekvägen 14, Solna",
    createdAt: "2026-11-03T05:58:00.000Z", aiLatencyMs: 2210,
    source: { kind: "email", from: "Sara Lind <sara@lindbygg.example>", subject: "Beställning v.46", sentAt: "2026-11-03T05:57:00.000Z",
      body: "Hej,\n\nVi behöver följande till Solna-projektet, leverans torsdag 12/11 före kl. 9:\n\nRegel 45x95, ?? st\nByggplast 0,2 2 rullar\nGaffatejp 4 rullar\n\nAdress: Ekvägen 14, Solna\n\nMed vänliga hälsningar\nSara Lind\nLind Bygg AB" },
    lines: [
      { raw: "Regel 45x95, ?? st", sku: "REG-45-95-3600", qty: null, flags: ["ILLEGIBLE"] },
      { raw: "Byggplast 0,2 2 rullar", sku: "FOL-PLAST-02", qty: 2 },
      { raw: "Gaffatejp 4 rullar", sku: "TEJ-VAV-50", qty: 4 },
    ],
  },
  {
    id: "ord_1040", country: "SE", channel: "TEXT", status: "DRAFT",
    customerRef: "Mikael Berg, Berg Tak & Fasad", deliveryDate: "2026-11-06", deliveryTime: ["07:00", "10:00"], deliveryAddress: "Tallvägen 3, Nacka",
    createdAt: "2026-11-03T05:31:00.000Z", aiLatencyMs: 1320,
    source: { kind: "sms", from: "Mikael Berg", sentAt: "2026-11-03T05:30:00.000Z",
      body: "Morgon! Kan ni skicka 10 rullar takpapp YAP och 2 pkt dyckert 75 till Tallvägen 3, Nacka på fredag mellan 7 och 10? /Mikael" },
    lines: [
      { raw: "10 rullar takpapp YAP", sku: "TAK-PAPP-UND-15", qty: 10 },
      { raw: "2 pkt dyckert 75", sku: "SPI-28-75-1", qty: 2 },
    ],
  },
  {
    id: "ord_1039", country: "SE", channel: "WEBSHOP", status: "APPROVED",
    customerRef: "Bygg & Montage Nord AB", deliveryDate: "2026-11-05", deliveryTime: ["06:30", "09:00"], deliveryAddress: "Industrivägen 22, Täby",
    createdAt: "2026-11-02T15:20:00.000Z", aiLatencyMs: null,
    source: { kind: "structured", system: "Webshop" },
    lines: [
      { raw: "BRK-MUR-25 x 40", sku: "BRK-MUR-25", qty: 40 },
      { raw: "CEM-25 x 12", sku: "CEM-25", qty: 12 },
      { raw: "TEJ-VAV-50 x 6", sku: "TEJ-VAV-50", qty: 6 },
    ],
  },
  {
    id: "ord_1038", country: "SE", channel: "EDI", status: "APPROVED", // was PICKING before Sweden ran only CP1 (D-031)
    customerRef: "Nordbygg Entreprenad AB", deliveryDate: "2026-11-04", deliveryTime: ["13:00", null], deliveryAddress: "Hamnvägen 8, Lidingö",
    createdAt: "2026-11-02T13:05:00.000Z", aiLatencyMs: null,
    source: { kind: "structured", system: "EDI" },
    lines: [
      { raw: "SKR-42-55-500 x 10", sku: "SKR-42-55-500", qty: 10 },
      { raw: "FOG-PU-750 x 24", sku: "FOG-PU-750", qty: 24 },
    ],
  },
  {
    id: "ord_1037", country: "SE", channel: "TEXT", status: "REJECTED",
    customerRef: "Anders Persson", deliveryDate: null, deliveryAddress: null,
    createdAt: "2026-11-02T10:12:00.000Z", aiLatencyMs: 990, rejectReason: "Same order as 1036, sent twice.",
    source: { kind: "sms", from: "Anders Persson", sentAt: "2026-11-02T10:11:00.000Z", body: "Hej igen, 8 säckar murbruk till lördag tack" },
    lines: [{ raw: "8 säckar murbruk", sku: "BRK-MUR-25", qty: 8 }],
  },
  {
    id: "ord_2011", country: "DK", channel: "TEXT", status: "DRAFT",
    customerRef: "Mette Hansen, Hansen Byg ApS", deliveryDate: "2026-11-05", deliveryAddress: "Strandvejen 40, Køge",
    createdAt: "2026-11-03T07:05:00.000Z", aiLatencyMs: 1650,
    source: { kind: "email", from: "Mette Hansen <mette@hansenbyg.example>", subject: "Bestilling", sentAt: "2026-11-03T07:04:00.000Z",
      body: "Hej,\n\nVi skal bruge 50 sække cement og 3 ruller gaffatape til Strandvejen 40, Køge, torsdag.\n\nVenlig hilsen\nMette" },
    lines: [
      { raw: "50 sække cement", sku: "CEM-25", qty: 50 },
      { raw: "3 ruller gaffatape", sku: "TEJ-VAV-50", qty: 3 },
    ],
  },
];

async function main() {
  const products = await prisma.product.findMany();
  if (products.length === 0) throw new Error("Catalog is empty: run `npm run db:seed` first.");
  const bySku = new Map(products.map((p) => [p.sku, p]));

  await prisma.order.deleteMany({ where: { id: { in: orders.map((o) => o.id) } } });

  for (const o of orders) {
    const withAi = o.aiLatencyMs !== null;
    const createdAt = new Date(o.createdAt);
    await prisma.order.create({
      data: {
        id: o.id,
        country: o.country,
        depot: DEPOTS[o.country],
        channel: o.channel,
        status: o.status,
        customerRef: o.customerRef,
        deliveryDate: o.deliveryDate ? new Date(`${o.deliveryDate}T00:00:00Z`) : null,
        deliveryTimeFrom: o.deliveryTime?.[0] ?? null,
        deliveryTimeTo: o.deliveryTime?.[1] ?? null,
        deliveryAddress: o.deliveryAddress,
        source: o.source,
        rejectReason: o.rejectReason ?? null,
        flags: [...(o.deliveryDate ? [] : ["MISSING_DELIVERY_DATE" as const]), ...(o.deliveryAddress ? [] : ["MISSING_DELIVERY_ADDRESS" as const])],
        createdAt,
        lines: {
          create: o.lines.map((l, i) => {
            const product = l.sku ? bySku.get(l.sku) : undefined;
            if (l.sku && !product) throw new Error(`${o.id}: SKU ${l.sku} not in catalog`);
            const aiValue: LineAiValue = {
              description: l.raw,
              candidates: l.candidates ?? (product ? [{ sku: product.sku, nameSv: product.nameSv, score: 0.9 }] : []),
              matchedSku: l.sku,
            };
            return {
              lineNo: i + 1,
              rawText: l.raw,
              productId: product?.id ?? null,
              qty: l.qty,
              unit: product?.unit ?? null,
              flags: l.flags ?? [],
              aiValue: withAi ? aiValue : Prisma.JsonNull,
            };
          }),
        },
        aiRuns: withAi
          ? { create: { promptVersion: "cp1-extract@v1", model: "demo (no AI connected)", inputHash: `demo-${o.id}`, latencyMs: o.aiLatencyMs!, valid: true, createdAt } }
          : undefined,
        auditEvents: {
          create: { checkpoint: "CP1", actor: "Demo seed", type: "ORDER_CREATED", payload: { channel: o.channel, demo: true }, createdAt },
        },
      },
    });
  }
  console.log(`Seeded ${orders.length} demo orders (${orders.map((o) => o.id).join(", ")}).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
