import { sql, num, numOrNull } from "@/lib/db";
import { isLoggedIn } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isLoggedIn())) return new Response("Non autorisé", { status: 401 });
  const id = Number((await params).id);
  const inv = (await sql`SELECT * FROM inventories WHERE id = ${id}`)[0];
  if (!inv) return new Response("Introuvable", { status: 404 });
  const rows = await sql`SELECT m.name, m.category, m.unit, m.unit_cost, c.expected, c.counted FROM inventory_counts c
                         JOIN materials m ON m.id = c.material_id WHERE c.inventory_id = ${id} ORDER BY m.category, m.name`;
  const f = (n: number | null) => (n === null ? "" : String(Math.round(n * 100) / 100).replace(".", ","));
  const esc = (s: string) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const lines = [["Catégorie", "Matière", "Unité", "Attendu", "Compté", "Écart", "Prix unitaire (€)", "Valeur comptée (€)"].join(";")];
  let total = 0;
  for (const r of rows) {
    const counted = numOrNull(r.counted);
    const cost = numOrNull(r.unit_cost);
    const val = counted !== null && cost !== null ? counted * cost : null;
    if (val) total += val;
    lines.push([esc(r.category), esc(r.name), esc(r.unit), f(num(r.expected)), f(counted), f(counted === null ? null : counted - num(r.expected)), f(cost), f(val)].join(";"));
  }
  lines.push(["", "TOTAL", "", "", "", "", "", f(total)].join(";"));
  const name = `inventaire-${String(inv.label).replace(/\s+/g, "-")}.csv`;
  return new Response("﻿" + lines.join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` },
  });
}
