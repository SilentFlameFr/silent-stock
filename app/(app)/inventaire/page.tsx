import Link from "next/link";
import { sql, num, numOrNull } from "@/lib/db";
import { fmt } from "@/lib/data";
import { startInventory, saveCounts, cancelInventory } from "@/app/actions";
import { IconBack } from "@/components/icons";

export default async function Inventaire({ searchParams }: { searchParams: Promise<{ saved?: string; done?: string }> }) {
  const { saved, done } = await searchParams;
  const inv = (await sql`SELECT * FROM inventories WHERE status = 'open' ORDER BY id DESC LIMIT 1`)[0];
  const history = await sql`SELECT * FROM inventories WHERE status = 'done' ORDER BY closed_at DESC LIMIT 12`;

  if (!inv) {
    const last = done ? await sql`SELECT m.name, m.unit, c.expected, c.counted FROM inventory_counts c JOIN materials m ON m.id = c.material_id
                                  WHERE c.inventory_id = ${Number(done)} AND c.counted IS NOT NULL AND c.counted <> c.expected ORDER BY m.name` : [];
    return (
      <>
        <Link href="/" className="back"><IconBack size={18} />Accueil</Link>
        <h1 className="title">Inventaire</h1>
        {done && (
          <div className="card stack">
            <div className="success">Inventaire validé ✓ Le stock a été mis à jour.</div>
            {last.length === 0 ? <div className="sub">Aucun écart, tout était juste 👌</div> : (
              <div className="lines">
                {last.map((r, i) => {
                  const d = num(r.counted) - num(r.expected);
                  return <div key={i} className="row"><span>{r.name}</span><span className={d > 0 ? "ok" : "bad"} style={{ fontWeight: 600 }}>{d > 0 ? "+" : ""}{fmt(d, r.unit)}</span></div>;
                })}
              </div>
            )}
            <a className="btn ghost" href={`/api/inventaire/${done}`}>Télécharger le récap (Excel / CSV)</a>
          </div>
        )}
        <div className="card stack">
          <div className="h2" style={{ fontSize: 16 }}>Inventaire de fin de mois</div>
          <div className="sub">Compte ce que tu as vraiment dans l'atelier. Silent Stock compare avec ce qu'il attendait, puis corrige le stock quand tu valides.</div>
          <form action={startInventory}><button className="btn gold block">Commencer l'inventaire</button></form>
        </div>
        {history.length > 0 && (
          <>
            <div className="section">Inventaires précédents</div>
            <div className="card lines">
              {history.map((h) => (
                <div key={h.id} className="row">
                  <span style={{ textTransform: "capitalize" }}>{h.label}</span>
                  <a href={`/api/inventaire/${h.id}`} className="small warn" style={{ fontWeight: 600 }}>Récap CSV</a>
                </div>
              ))}
            </div>
          </>
        )}
      </>
    );
  }

  const rows = await sql`SELECT c.material_id, c.expected, c.counted, m.name, m.unit, m.category FROM inventory_counts c
                         JOIN materials m ON m.id = c.material_id WHERE c.inventory_id = ${inv.id} ORDER BY m.category, m.name`;
  const counted = rows.filter((r) => r.counted !== null).length;
  const cats = [...new Set(rows.map((r) => r.category as string))];

  return (
    <>
      <Link href="/" className="back"><IconBack size={18} />Accueil</Link>
      <div>
        <h1 className="title" style={{ textTransform: "capitalize" }}>Inventaire · {inv.label}</h1>
        <div className="sub">Tape ce que tu comptes. Laisse vide ce que tu n'as pas encore compté.</div>
      </div>
      <div className="card stack">
        <div className="row" style={{ fontSize: 13 }}><b>{counted} / {rows.length} comptés</b></div>
        <div style={{ height: 8, borderRadius: 4, background: "var(--line)", overflow: "hidden" }}>
          <div style={{ height: 8, width: `${rows.length ? Math.max(2, (counted / rows.length) * 100) : 0}%`, background: "var(--gold)" }} />
        </div>
      </div>
      {saved && <div className="success">Comptage enregistré ✓ Tu peux reprendre plus tard.</div>}

      <form action={saveCounts} className="stack">
        <input type="hidden" name="inventory_id" value={inv.id} />
        {cats.map((c) => (
          <div key={c} className="stack">
            <div className="section">{c}</div>
            {rows.filter((r) => r.category === c).map((r) => {
              const counted = numOrNull(r.counted);
              const d = counted === null ? null : counted - num(r.expected);
              return (
                <div key={r.material_id} className="item">
                  <div className="grow">
                    <div className="name">{r.name}</div>
                    <div className="meta">Attendu {fmt(num(r.expected), r.unit)}{d !== null && <> · <span className={d === 0 ? "ok" : "bad"} style={{ fontWeight: 600 }}>{d === 0 ? "OK" : `écart ${d > 0 ? "+" : ""}${fmt(d, r.unit)}`}</span></>}</div>
                  </div>
                  <input className="input num" style={{ width: 90 }} name={`c:${r.material_id}`} defaultValue={counted ?? ""} inputMode="decimal" aria-label={`Compté pour ${r.name}`} placeholder={r.unit} />
                </div>
              );
            })}
          </div>
        ))}
        {rows.length === 0 && <div className="card sub">Aucune matière dans le stock pour l'instant.</div>}
        <button className="btn ghost block" name="finish" value="0">Enregistrer le comptage</button>
        <button className="btn block" name="finish" value="1">Valider l'inventaire et corriger le stock</button>
      </form>
      <form action={cancelInventory}>
        <input type="hidden" name="inventory_id" value={inv.id} />
        <button className="btn danger block">Annuler cet inventaire</button>
      </form>
    </>
  );
}
