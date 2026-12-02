import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, num } from "@/lib/db";
import { getMaterial, fmt, euro } from "@/lib/data";
import { moveStock, archiveMaterial } from "@/app/actions";
import { IconBack } from "@/components/icons";

const KIND: Record<string, string> = {
  entree: "Entrée", sortie: "Utilisé", correction: "Correction", inventaire: "Inventaire", commande: "Commande",
};

export default async function MaterialPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; scan?: string }> }) {
  const { id } = await params;
  const { ok, scan } = await searchParams;
  const m = await getMaterial(Number(id));
  if (!m) notFound();
  const history = await sql`SELECT * FROM movements WHERE material_id = ${m.id} ORDER BY created_at DESC LIMIT 30`;

  return (
    <>
      <Link href="/stock" className="back"><IconBack size={18} />Stock</Link>
      <div>
        <div className="small" style={{ color: "var(--gold)", fontWeight: 600 }}>{m.category}{m.supplier ? ` · ${m.supplier}` : ""}</div>
        <h1 className="title">{m.name}</h1>
        {(m.sku || m.barcode) && <div className="sub">{[m.sku && `Réf. ${m.sku}`, m.barcode && `Code ${m.barcode}`].filter(Boolean).join(" · ")}</div>}
      </div>
      {ok && <div className="success">C'est enregistré ✓</div>}
      {scan && <div className="success">Produit reconnu ✓</div>}

      <div className="grid2">
        <div className="card stat"><div className="label">Stock réel</div><div className="value">{fmt(m.quantity, m.unit)}</div></div>
        <div className="card stat"><div className="label">Prévisionnel</div><div className={`value ${m.low ? "bad" : m.reserved ? "warn" : ""}`}>{fmt(m.forecast, m.unit)}</div>
          {m.reserved > 0 && <div className="small">{fmt(m.reserved, m.unit)} réservés par des commandes</div>}</div>
        <div className="card stat"><div className="label">Seuil d'alerte</div><div className="value" style={{ fontSize: 20 }}>{m.threshold !== null ? fmt(m.threshold, m.unit) : "—"}</div></div>
        <div className="card stat"><div className="label">Valeur</div><div className="value" style={{ fontSize: 20 }}>{m.unit_cost ? euro(m.unit_cost * Math.max(0, m.quantity)) : "—"}</div></div>
      </div>

      <form action={moveStock} className="card form">
        <input type="hidden" name="id" value={m.id} />
        <div className="h2" style={{ fontSize: 16 }}>Mouvement de stock</div>
        <div className="chips" role="radiogroup">
          {[["utiliser", "Utiliser"], ["ajouter", "Ajouter"], ["corriger", "Corriger le total"]].map(([v, l], i) => (
            <label key={v} className="chip" style={{ gap: 6 }}>
              <input type="radio" name="mode" value={v} defaultChecked={i === 0} /> {l}
            </label>
          ))}
        </div>
        <div className="row">
          <input className="input num" name="amount" inputMode="decimal" placeholder="Quantité" required aria-label="Quantité" />
          <span style={{ fontWeight: 600, minWidth: 40 }}>{m.unit}</span>
        </div>
        <input className="input" name="note" placeholder="Note (facultatif)" aria-label="Note" />
        <button className="btn block">Valider</button>
      </form>

      <div className="card">
        <div className="h2" style={{ fontSize: 15 }}>Historique</div>
        {history.length === 0 && <div className="sub" style={{ paddingTop: 8 }}>Aucun mouvement.</div>}
        <div className="lines">
          {history.map((h) => (
            <div key={h.id} className="row">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{KIND[h.kind] ?? h.kind}{h.note ? ` · ${h.note}` : ""}</div>
                <div className="small">{new Date(h.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}</div>
              </div>
              <div className={num(h.delta) >= 0 ? "ok" : "bad"} style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                {num(h.delta) > 0 ? "+" : ""}{fmt(num(h.delta), m.unit)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid2">
        <Link href={`/stock/${m.id}/modifier`} className="btn ghost">Modifier</Link>
        <Link href={`/etiquette/${m.id}`} className="btn ghost">Étiquette</Link>
      </div>
      <form action={archiveMaterial}>
        <input type="hidden" name="id" value={m.id} />
        <button className="btn danger block">Retirer du stock (archiver)</button>
      </form>
    </>
  );
}
