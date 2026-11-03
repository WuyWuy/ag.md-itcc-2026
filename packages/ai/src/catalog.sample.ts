import type { Product } from "@agmd/shared";

// DRAFT catalog for testing packages/ai on its own until Huy's seed (T05, ~120 products) exists.
// All products and EANs are invented (2000000000xxx = in-store codes). Do not use for the real seed.

const rows: [sku: string, nameSv: string, unit: string][] = [
  ["CEM-25", "Cement 25 kg", "säck"],
  ["CEM-SNABB-25", "Snabbcement 25 kg", "säck"],
  ["GIPS-13", "Gipsskiva standard 13 mm 1200x2400", "st"],
  ["GIPS-15", "Gipsskiva standard 15 mm 1200x2400", "st"],
  ["GIPS-13-VR", "Gipsskiva våtrum 13 mm 1200x2400", "st"],
  ["REG-45-95", "Regel 45x95 mm 3,0 m", "st"],
  ["REG-45-70", "Regel 45x70 mm 3,0 m", "st"],
  ["SKR-GIPS-39-35", "Gipsskruv 3,9x35 mm 200 st", "förp"],
  ["SKR-42-55-200", "Träskruv 4,2x55 mm 200 st", "förp"],
  ["SKR-42-55-500", "Träskruv 4,2x55 mm 500 st", "förp"],
  ["SKR-60-40", "Skruv 6x40 mm 100 st", "förp"],
  ["SPIK-75", "Spik 75 mm 1 kg", "förp"],
  ["TEJP-BYGG", "Byggtejp 50 mm 25 m", "rulle"],
  ["FAST-15", "Fästmassa 15 kg", "säck"],
  ["SPACK-5L", "Spackel färdigt 5 liter", "hink"],
  ["KAKEL-VIT-BL", "Kakel vit blank 20x20 cm", "förp"],
  ["KAKEL-VIT-MA", "Kakel vit matt 20x20 cm", "förp"],
  ["FOG-GRA-5", "Fogmassa grå 5 kg", "säck"],
  ["ISO-95", "Isolering mineralull 95 mm", "förp"],
  ["PLY-12", "Plywood 12 mm 1220x2440", "st"],
  ["OSB-11", "OSB-skiva 11 mm 1220x2440", "st"],
  ["FOLIE-PLAST", "Plastfolie byggplast 0,2 mm 25 m", "rulle"],
];

export const sampleCatalog: Product[] = rows.map(([sku, nameSv, unit], i) => ({
  id: sku,
  sku,
  ean: `2000000000${String(i + 1).padStart(3, "0")}`,
  nameSv,
  unit,
  barcoded: true,
}));
