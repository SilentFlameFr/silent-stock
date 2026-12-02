import { sql, num, numOrNull, getSetting } from "./db";
import { reservedByMaterial, syncOrders } from "./stock";
import { shopifyConfigured } from "./shopify";

export const CATEGORIES = ["Cire", "Parfum", "Colorant", "Mèche", "Contenant", "Moule", "Emballage", "Autre"];
export const UNITS = ["g", "kg", "mL", "L", "pièce"];

export type Material = {
  id: number; name: string; category: string; unit: string; quantity: number; threshold: number | null;
  unit_cost: number | null; supplier: string | null; sku: string | null; barcode: string | null;
  reserved: number; forecast: number; low: boolean;
};

export async function getMaterials(): Promise<Material[]> {
  const rows = await sql`SELECT * FROM materials WHERE archived = FALSE ORDER BY category, name`;
  const reserved = await reservedByMaterial();
  return rows.map((r) => {
    const quantity = num(r.quantity);
    const res = reserved.get(r.id) ?? 0;
    const threshold = numOrNull(r.threshold);
    const forecast = quantity - res;
    return {
      id: r.id, name: r.name, category: r.category, unit: r.unit, quantity, threshold,
      unit_cost: numOrNull(r.unit_cost), supplier: r.supplier, sku: r.sku, barcode: r.barcode,
      reserved: res, forecast, low: threshold !== null && forecast <= threshold,
    };
  });
}

export async function getMaterial(id: number): Promise<Material | null> {
  const all = await getMaterials();
  return all.find((m) => m.id === id) ?? null;
}

export function fmt(n: number, unit?: string): string {
  const r = Math.round(n * 10) / 10;
  const s = r.toLocaleString("fr-FR", { maximumFractionDigits: 1 }).replace("-", "−");
  return unit ? `${s} ${unit}` : s;
}

export function euro(n: number): string {
  return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

/** Synchronise avec Shopify si la dernière synchro date de plus de 2 minutes. */
export async function autoSync(): Promise<string | null> {
  if (!shopifyConfigured()) return null;
  try {
    const last = await getSetting("last_sync");
    if (!last || Date.now() - new Date(last).getTime() > 2 * 60_000) await syncOrders();
    return null;
  } catch (e: any) {
    return e?.message ?? "Synchro Shopify impossible";
  }
}
