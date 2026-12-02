import { sql, num, setSetting } from "./db";
import { fetchRecentOrders } from "./shopify";

export type Opt = { name: string; value: string };

export const norm = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function optionKind(name: string): "parfum" | "couleur" | null {
  const n = norm(name);
  if (/parfum|senteur|odeur|fragrance|scent/.test(n)) return "parfum";
  if (/couleur|color|colour|teinte/.test(n)) return "couleur";
  return null;
}

/** Clé de recette : le produit + les options qui ne sont ni parfum ni couleur (taille, poids, type…). */
export function recipeKey(productId: string, options: Opt[]): string {
  const rest = options
    .filter((o) => !optionKind(o.name) && !(o.name === "Title" && o.value === "Default Title"))
    .map((o) => o.value.trim());
  return rest.length ? `${productId}|${rest.join(" / ")}` : productId;
}

export function recipeLabel(key: string, productTitle: string): string {
  const i = key.indexOf("|");
  return i === -1 ? productTitle : `${productTitle} · ${key.slice(i + 1)}`;
}

type Recipe = {
  product_id: string; wax_material_id: number | null; wax_g: number; perfume_pct: number; dye_g: number;
  wick_material_id: number | null; wick_count: number; container_material_id: number | null;
};

type Ctx = { recipes: Map<string, Recipe>; map: Map<string, number> };

async function loadCtx(): Promise<Ctx> {
  const rs = await sql`SELECT * FROM recipes`;
  const ms = await sql`SELECT kind, value, material_id FROM option_map WHERE material_id IS NOT NULL`;
  const recipes = new Map<string, Recipe>();
  for (const r of rs) {
    recipes.set(r.product_id, {
      product_id: r.product_id, wax_material_id: r.wax_material_id, wax_g: num(r.wax_g), perfume_pct: num(r.perfume_pct),
      dye_g: num(r.dye_g), wick_material_id: r.wick_material_id, wick_count: num(r.wick_count), container_material_id: r.container_material_id,
    });
  }
  const map = new Map<string, number>();
  for (const m of ms) map.set(`${m.kind}:${norm(m.value)}`, m.material_id);
  return { recipes, map };
}

/** Matières nécessaires pour `qty` unités d'une ligne de commande. null = pas de recette. */
export function needsFor(ctx: Ctx, productId: string | null, options: Opt[], qty: number): { material_id: number; amount: number }[] | null {
  if (!productId) return null;
  const r = ctx.recipes.get(recipeKey(productId, options)) ?? ctx.recipes.get(productId);
  if (!r) return null;
  const out: { material_id: number; amount: number }[] = [];
  const add = (id: number | null | undefined, amount: number) => {
    if (id && amount > 0) out.push({ material_id: id, amount });
  };
  add(r.wax_material_id, r.wax_g * qty);
  for (const o of options) {
    const kind = optionKind(o.name);
    if (!kind) continue;
    const mat = ctx.map.get(`${kind}:${norm(o.value)}`);
    if (kind === "parfum") add(mat, (r.wax_g * r.perfume_pct) / 100 * qty);
    if (kind === "couleur") add(mat, r.dye_g * qty);
  }
  add(r.wick_material_id, r.wick_count * qty);
  add(r.container_material_id, qty);
  return out;
}

/** Quantités réservées par les commandes pas encore traitées (le prévisionnel). */
export async function reservedByMaterial(): Promise<Map<number, number>> {
  const ctx = await loadCtx();
  const lines = await sql`
    SELECT l.product_id, l.options, l.unfulfilled FROM order_lines l
    JOIN orders o ON o.id = l.order_id
    WHERE o.status <> 'cancelled' AND l.unfulfilled > 0`;
  const res = new Map<number, number>();
  for (const l of lines) {
    for (const n of needsFor(ctx, l.product_id, l.options as Opt[], l.unfulfilled) ?? []) {
      res.set(n.material_id, (res.get(n.material_id) ?? 0) + n.amount);
    }
  }
  return res;
}

export async function addMovement(materialId: number, delta: number, kind: string, note: string | null) {
  if (!delta) return;
  await sql`INSERT INTO movements (material_id, delta, kind, note) VALUES (${materialId}, ${delta}, ${kind}, ${note})`;
  await sql`UPDATE materials SET quantity = quantity + ${delta} WHERE id = ${materialId}`;
}

/**
 * Récupère les commandes Shopify. Les articles d'une commande sont déduits des matières
 * seulement quand ils sont traités (expédiés). Au tout premier passage, l'historique déjà
 * traité est enregistré sans rien déduire.
 */
export async function syncOrders(): Promise<{ orders: number; deducted: number }> {
  const first = (await sql`SELECT count(*)::int AS n FROM orders`)[0].n === 0;
  const orders = await fetchRecentOrders(60);
  const ctx = await loadCtx();
  let deducted = 0;

  for (const o of orders) {
    await sql`INSERT INTO orders (id, name, created_at, status, synced_at)
              VALUES (${o.id}, ${o.name}, ${o.createdAt}, ${o.status}, now())
              ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, synced_at = now()`;
    for (const l of o.lines) {
      const fulfilled = Math.max(0, l.quantity - l.unfulfilled);
      const prev = await sql`SELECT deducted FROM order_lines WHERE id = ${l.id}`;
      const already = prev.length ? Number(prev[0].deducted) : first ? fulfilled : 0;
      const needs = needsFor(ctx, l.productId, l.options, 1);
      const todo = fulfilled - already;
      const missing = needs === null && o.status !== "cancelled" && (todo > 0 || l.unfulfilled > 0);
      await sql`INSERT INTO order_lines (id, order_id, product_id, product_title, variant_title, options, quantity, unfulfilled, deducted, missing_recipe)
                VALUES (${l.id}, ${o.id}, ${l.productId}, ${l.title}, ${l.variantTitle}, ${JSON.stringify(l.options)}, ${l.quantity}, ${l.unfulfilled}, ${already}, ${missing})
                ON CONFLICT (id) DO UPDATE SET quantity = EXCLUDED.quantity, unfulfilled = EXCLUDED.unfulfilled, options = EXCLUDED.options,
                  missing_recipe = CASE WHEN EXCLUDED.unfulfilled > 0 THEN EXCLUDED.missing_recipe
                                        ELSE order_lines.missing_recipe OR EXCLUDED.missing_recipe END`;
      if (todo > 0 && o.status !== "cancelled") {
        // On « réserve » la déduction avant de l'appliquer : si deux synchros tournent en même temps, une seule passe.
        const claimed = await sql`UPDATE order_lines SET deducted = ${fulfilled} WHERE id = ${l.id} AND deducted = ${already} RETURNING id`;
        if (claimed.length) {
          for (const n of needsFor(ctx, l.productId, l.options, todo) ?? []) {
            await addMovement(n.material_id, -n.amount, "commande", `${o.name} · ${l.title}${l.variantTitle ? " " + l.variantTitle : ""} ×${todo}`);
          }
          deducted += todo;
        }
      }
    }
  }
  await setSetting("last_sync", new Date().toISOString());
  return { orders: orders.length, deducted };
}
