"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { sql, num } from "@/lib/db";
import { checkPassword, startSession, endSession, requireAuth } from "@/lib/auth";
import { addMovement, syncOrders } from "@/lib/stock";
import { registerWebhooks } from "@/lib/shopify";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const nOrNull = (f: FormData, k: string) => {
  const v = str(f, k).replace(",", ".");
  return v === "" ? null : Number(v);
};

export async function login(_: unknown, f: FormData) {
  if (!process.env.APP_PASSWORD) return { error: "Ajoute APP_PASSWORD dans les variables Vercel." };
  if (!checkPassword(str(f, "password"))) return { error: "Mot de passe incorrect." };
  await startSession();
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function saveMaterial(f: FormData) {
  await requireAuth();
  const id = str(f, "id");
  const data = {
    name: str(f, "name"),
    category: str(f, "category") || "Autre",
    unit: str(f, "unit") || "pièce",
    threshold: nOrNull(f, "threshold"),
    unit_cost: nOrNull(f, "unit_cost"),
    supplier: str(f, "supplier") || null,
    sku: str(f, "sku") || null,
    barcode: str(f, "barcode") || null,
  };
  if (!data.name) throw new Error("Le nom est obligatoire.");
  if (id) {
    await sql`UPDATE materials SET name=${data.name}, category=${data.category}, unit=${data.unit}, threshold=${data.threshold},
      unit_cost=${data.unit_cost}, supplier=${data.supplier}, sku=${data.sku}, barcode=${data.barcode} WHERE id=${Number(id)}`;
    revalidatePath("/", "layout");
    redirect(`/stock/${id}`);
  }
  const start = nOrNull(f, "quantity") ?? 0;
  const r = await sql`INSERT INTO materials (name, category, unit, quantity, threshold, unit_cost, supplier, sku, barcode)
    VALUES (${data.name}, ${data.category}, ${data.unit}, 0, ${data.threshold}, ${data.unit_cost}, ${data.supplier}, ${data.sku}, ${data.barcode})
    RETURNING id`;
  const newId = r[0].id as number;
  if (start) await addMovement(newId, start, "entree", "Stock de départ");
  revalidatePath("/", "layout");
  redirect(`/stock/${newId}`);
}

export async function archiveMaterial(f: FormData) {
  await requireAuth();
  await sql`UPDATE materials SET archived = TRUE WHERE id = ${Number(str(f, "id"))}`;
  revalidatePath("/", "layout");
  redirect("/stock");
}

export async function moveStock(f: FormData) {
  await requireAuth();
  const id = Number(str(f, "id"));
  const mode = str(f, "mode");
  const amount = Number(str(f, "amount").replace(",", ".")) || 0;
  const note = str(f, "note") || null;
  if (mode === "corriger") {
    const cur = await sql`SELECT quantity FROM materials WHERE id = ${id}`;
    await addMovement(id, amount - num(cur[0]?.quantity), "correction", note);
  } else if (mode === "ajouter") {
    await addMovement(id, amount, "entree", note);
  } else {
    await addMovement(id, -amount, "sortie", note);
  }
  revalidatePath("/", "layout");
  redirect(`/stock/${id}?ok=1`);
}

export async function saveRecipe(f: FormData) {
  await requireAuth();
  const key = str(f, "key");
  const title = str(f, "title");
  const idOrNull = (k: string) => (str(f, k) ? Number(str(f, k)) : null);
  await sql`INSERT INTO recipes (product_id, product_title, wax_material_id, wax_g, perfume_pct, dye_g, wick_material_id, wick_count, container_material_id, updated_at)
    VALUES (${key}, ${title}, ${idOrNull("wax_material_id")}, ${nOrNull(f, "wax_g")}, ${nOrNull(f, "perfume_pct")}, ${nOrNull(f, "dye_g")},
            ${idOrNull("wick_material_id")}, ${nOrNull(f, "wick_count")}, ${idOrNull("container_material_id")}, now())
    ON CONFLICT (product_id) DO UPDATE SET product_title=EXCLUDED.product_title, wax_material_id=EXCLUDED.wax_material_id, wax_g=EXCLUDED.wax_g,
      perfume_pct=EXCLUDED.perfume_pct, dye_g=EXCLUDED.dye_g, wick_material_id=EXCLUDED.wick_material_id, wick_count=EXCLUDED.wick_count,
      container_material_id=EXCLUDED.container_material_id, updated_at=now()`;
  revalidatePath("/", "layout");
  redirect(`/bougies/${encodeURIComponent(str(f, "productId"))}?ok=1`);
}

export async function saveOptionMap(f: FormData) {
  await requireAuth();
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("map:")) continue;
    const [, kind, ...rest] = k.split(":");
    const value = rest.join(":");
    const mid = String(v) ? Number(v) : null;
    if (mid) {
      await sql`INSERT INTO option_map (kind, value, material_id) VALUES (${kind}, ${value}, ${mid})
                ON CONFLICT (kind, value) DO UPDATE SET material_id = EXCLUDED.material_id`;
    } else {
      await sql`DELETE FROM option_map WHERE kind = ${kind} AND value = ${value}`;
    }
  }
  revalidatePath("/", "layout");
  redirect("/correspondances?ok=1");
}

export async function syncNow() {
  await requireAuth();
  await syncOrders();
  revalidatePath("/", "layout");
}

export async function connectWebhooks() {
  await requireAuth();
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const msgs = await registerWebhooks(`https://${host}/api/shopify/webhook`);
  revalidatePath("/reglages");
  redirect(`/reglages?wh=${encodeURIComponent(msgs.join(" · "))}`);
}

export async function startInventory() {
  await requireAuth();
  const label = new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const r = await sql`INSERT INTO inventories (label) VALUES (${label}) RETURNING id`;
  const inv = r[0].id as number;
  await sql`INSERT INTO inventory_counts (inventory_id, material_id, expected)
            SELECT ${inv}, id, quantity FROM materials WHERE archived = FALSE`;
  redirect("/inventaire");
}

export async function saveCounts(f: FormData) {
  await requireAuth();
  const inv = Number(str(f, "inventory_id"));
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("c:")) continue;
    const mid = Number(k.slice(2));
    const val = String(v).trim().replace(",", ".");
    await sql`UPDATE inventory_counts SET counted = ${val === "" ? null : Number(val)} WHERE inventory_id = ${inv} AND material_id = ${mid}`;
  }
  if (str(f, "finish") === "1") {
    const rows = await sql`SELECT c.material_id, c.counted, m.quantity FROM inventory_counts c JOIN materials m ON m.id = c.material_id
                           WHERE c.inventory_id = ${inv} AND c.counted IS NOT NULL`;
    for (const r of rows) {
      const delta = num(r.counted) - num(r.quantity);
      if (Math.abs(delta) > 1e-9) await addMovement(r.material_id, delta, "inventaire", null);
    }
    await sql`UPDATE inventories SET status = 'done', closed_at = now() WHERE id = ${inv}`;
    revalidatePath("/", "layout");
    redirect(`/inventaire?done=${inv}`);
  }
  revalidatePath("/inventaire");
  redirect("/inventaire?saved=1");
}

export async function cancelInventory(f: FormData) {
  await requireAuth();
  await sql`DELETE FROM inventories WHERE id = ${Number(str(f, "inventory_id"))} AND status = 'open'`;
  redirect("/inventaire");
}

