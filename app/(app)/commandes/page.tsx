import Link from "next/link";
import { sql, getSetting } from "@/lib/db";
import { autoSync } from "@/lib/data";
import { shopifyConfigured } from "@/lib/shopify";
import { syncNow } from "@/app/actions";
import { IconSync } from "@/components/icons";

type Line = { product_title: string; variant_title: string | null; quantity: number; unfulfilled: number; missing_recipe: boolean };

export default async function Commandes() {
  if (!shopifyConfigured()) {
    return (<><h1 className="title">Commandes</h1><div className="notice">Shopify n'est pas encore connecté (voir Réglages).</div></>);
  }
  const err = await autoSync();
  const rows = await sql`SELECT o.id, o.name, o.created_at, o.status,
      json_agg(json_build_object('product_title', l.product_title, 'variant_title', l.variant_title, 'quantity', l.quantity,
        'unfulfilled', l.unfulfilled, 'missing_recipe', l.missing_recipe)) AS lines
    FROM orders o JOIN order_lines l ON l.order_id = o.id
    GROUP BY o.id ORDER BY o.created_at DESC LIMIT 60`;
  const lastSync = await getSetting("last_sync");
  const open = rows.filter((o) => o.status !== "cancelled" && (o.lines as Line[]).some((l) => l.unfulfilled > 0));
  const done = rows.filter((o) => o.status === "fulfilled").slice(0, 20);
  const date = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" });

  return (
    <>
      <div className="top">
        <h1 className="title">Commandes</h1>
        <form action={syncNow}><button className="iconbtn dark" aria-label="Synchroniser"><IconSync size={20} /></button></form>
      </div>
      <div className="small">{err ?? (lastSync ? `Synchro ${new Date(lastSync).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}` : "")}</div>
      <div className="grid2">
        <div className="card"><div className="badge warn">Prévisionnel</div><div className="small">Commande reçue : réservé, pas encore déduit.</div></div>
        <div className="card"><div className="badge ok">Stock réel</div><div className="small">Commande « Traitée » : déduit pour de bon.</div></div>
      </div>

      <div className="section">À traiter · {open.length}</div>
      {open.length === 0 && <div className="card sub">Rien à traiter, tout est expédié.</div>}
      {open.map((o) => (
        <div key={o.id} className="card gold stack">
          <div className="row">
            <div style={{ fontWeight: 600 }}>{o.name} <span className="small">· {date(o.created_at)}</span></div>
            <span className="pill">À traiter</span>
          </div>
          {(o.lines as Line[]).filter((l) => l.unfulfilled > 0).map((l, i) => (
            <div key={i} className="row" style={{ fontSize: 14 }}>
              <span>{l.product_title}{l.variant_title ? ` · ${l.variant_title}` : ""}{l.missing_recipe && <span className="badge bad"> · sans recette</span>}</span>
              <span className="warn" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>×{l.unfulfilled} prévu</span>
            </div>
          ))}
        </div>
      ))}

      <div className="section">Traitées · déduites du stock</div>
      <div className="card lines">
        {done.map((o) => (
          <div key={o.id} className="row">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{o.name} <span className="small">· {date(o.created_at)}</span></div>
              <div className="small">{(o.lines as Line[]).map((l) => `${l.product_title}${l.variant_title ? " " + l.variant_title : ""} ×${l.quantity}`).join(", ")}</div>
            </div>
            {(o.lines as Line[]).some((l) => l.missing_recipe)
              ? <Link href="/bougies" className="badge bad" style={{ whiteSpace: "nowrap" }}>sans recette</Link>
              : <span className="badge ok">déduit</span>}
          </div>
        ))}
      </div>
    </>
  );
}
