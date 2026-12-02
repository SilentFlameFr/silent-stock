import Link from "next/link";
import { getMaterials, fmt, CATEGORIES } from "@/lib/data";
import { IconPlus } from "@/components/icons";

export default async function StockPage({ searchParams }: { searchParams: Promise<{ cat?: string; filtre?: string; q?: string }> }) {
  const { cat, filtre, q } = await searchParams;
  const all = await getMaterials();
  const cats = CATEGORIES.filter((c) => all.some((m) => m.category === c));
  let items = all;
  if (cat) items = items.filter((m) => m.category === cat);
  if (filtre === "bas") items = items.filter((m) => m.low);
  if (q) {
    const s = q.toLowerCase();
    items = items.filter((m) => [m.name, m.sku, m.barcode, m.supplier].some((x) => x?.toLowerCase().includes(s)));
  }

  return (
    <>
      <div className="top">
        <h1 className="title">Stock</h1>
        <Link href="/stock/new" className="iconbtn dark" aria-label="Ajouter une matière"><IconPlus size={20} /></Link>
      </div>
      <div className="seg">
        <Link href="/stock" className="on">Matières premières</Link>
        <Link href="/bougies">Mes bougies</Link>
      </div>
      <form>
        <input className="input" name="q" defaultValue={q} placeholder="Rechercher un nom, une réf…" aria-label="Rechercher" />
      </form>
      <div className="chips">
        <Link href="/stock" className={`chip ${!cat && !filtre ? "on" : ""}`}>Tout</Link>
        <Link href="/stock?filtre=bas" className={`chip ${filtre === "bas" ? "on" : ""}`}>Stock bas</Link>
        {cats.map((c) => (
          <Link key={c} href={`/stock?cat=${encodeURIComponent(c)}`} className={`chip ${cat === c ? "on" : ""}`}>{c}</Link>
        ))}
      </div>

      {all.length === 0 && (
        <div className="card stack">
          <div className="h2">Ton stock est vide</div>
          <div className="sub">Commence par ajouter ta cire, tes parfums, tes colorants et tes mèches.</div>
          <Link href="/stock/new" className="btn">Ajouter une matière</Link>
        </div>
      )}

      <div className="list">
        {items.map((m) => (
          <Link key={m.id} href={`/stock/${m.id}`} className="item">
            <div className="grow">
              <div className="name">{m.name}</div>
              <div className="meta">{m.category}{m.sku ? ` · ${m.sku}` : ""}</div>
            </div>
            <div>
              <div className="qty">{fmt(m.quantity, m.unit)}</div>
              {m.reserved > 0 ? (
                <div className={`badge ${m.low ? "bad" : "warn"}`} style={{ textAlign: "right" }}>prévu {fmt(m.forecast, m.unit)}</div>
              ) : m.low ? (
                <div className="badge bad" style={{ textAlign: "right" }}>stock bas</div>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
