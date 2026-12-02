import Link from "next/link";
import { sql, getSetting } from "@/lib/db";
import { getMaterials, autoSync, euro, fmt } from "@/lib/data";
import { shopifyConfigured } from "@/lib/shopify";
import { syncNow } from "../actions";
import { IconFlame, IconGear, IconScan, IconClipboard, IconSync } from "@/components/icons";

export default async function Home() {
  const syncError = await autoSync();
  const materials = await getMaterials();
  const value = materials.reduce((s, m) => s + (m.unit_cost ? m.unit_cost * Math.max(0, m.quantity) : 0), 0);
  const low = materials.filter((m) => m.low);
  const open = (await sql`SELECT count(DISTINCT o.id)::int AS n FROM orders o JOIN order_lines l ON l.order_id = o.id
                          WHERE o.status <> 'cancelled' AND l.unfulfilled > 0`)[0].n as number;
  const inv = (await sql`SELECT id, label FROM inventories WHERE status = 'open' ORDER BY id DESC LIMIT 1`)[0];
  const lastInv = (await sql`SELECT closed_at FROM inventories WHERE status = 'done' ORDER BY closed_at DESC LIMIT 1`)[0];
  const lastSync = await getSetting("last_sync");
  const month = new Date().toLocaleDateString("fr-FR", { month: "long", timeZone: "Europe/Paris" });
  const doneThisMonth = lastInv && new Date(lastInv.closed_at).getMonth() === new Date().getMonth();

  return (
    <>
      <div className="top">
        <div className="brand">
          <span style={{ color: "var(--gold)" }}><IconFlame size={30} /></span>
          <div>
            <h1 className="title" style={{ fontSize: 22 }}>Silent Stock</h1>
            <div className="small">Silent Flame · Pélussin</div>
          </div>
        </div>
        <Link href="/reglages" className="iconbtn" aria-label="Réglages"><IconGear size={20} /></Link>
      </div>

      <Link href="/scan" className="hero">
        <IconScan size={40} />
        <div>
          <div className="t">Scanner un produit</div>
          <div style={{ fontSize: 13, opacity: 0.9 }}>Entrée, sortie ou utilisation</div>
        </div>
      </Link>

      <Link href="/inventaire" className="card gold row" style={{ alignItems: "center" }}>
        <span style={{ color: "var(--gold)" }}><IconClipboard size={28} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{inv ? `Inventaire de ${inv.label} en cours` : `Inventaire de ${month}`}</div>
          <div className="small">{inv ? "Reprendre le comptage" : doneThisMonth ? "Déjà fait ce mois-ci ✓" : "À faire en fin de mois"}</div>
        </div>
        <span className="warn" style={{ fontSize: 13, fontWeight: 600 }}>{inv ? "Reprendre" : "Ouvrir"}</span>
      </Link>

      <div className="grid2">
        <Link href="/stock" className="card stat"><div className="label">Matières premières</div><div className="value">{materials.length}</div></Link>
        <div className="card stat"><div className="label">Valeur du stock</div><div className="value">{euro(value)}</div></div>
        <Link href="/commandes" className="card stat"><div className="label">Commandes à traiter</div><div className="value" style={{ color: open ? "var(--gold)" : undefined }}>{open}</div></Link>
        <Link href="/stock?filtre=bas" className="card stat"><div className="label">Stock bas (prévu)</div><div className="value" style={{ color: low.length ? "var(--red)" : undefined }}>{low.length}</div></Link>
      </div>

      {low.length > 0 && (
        <div className="card">
          <div className="h2" style={{ fontSize: 15, marginBottom: 4 }}>À racheter bientôt</div>
          <div className="lines">
            {low.slice(0, 6).map((m) => (
              <Link key={m.id} href={`/stock/${m.id}`} className="row">
                <span>{m.name}</span>
                <span className="bad" style={{ fontWeight: 600 }}>{fmt(m.forecast, m.unit)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="card row">
        <div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>Shopify</div>
          <div className="small">
            {!shopifyConfigured() ? "Pas encore connecté" : syncError ? syncError : lastSync ? `Synchro ${new Date(lastSync).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}` : "Jamais synchronisé"}
          </div>
        </div>
        {shopifyConfigured() && (
          <form action={syncNow}><button className="iconbtn dark" aria-label="Synchroniser"><IconSync size={20} /></button></form>
        )}
      </div>
    </>
  );
}
