import Link from "next/link";
import { sql } from "@/lib/db";
import { fetchProducts, shopifyConfigured } from "@/lib/shopify";
import { optionKind, norm } from "@/lib/stock";
import { getMaterials } from "@/lib/data";
import { saveOptionMap } from "@/app/actions";
import { IconBack } from "@/components/icons";

export default async function Correspondances({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  if (!shopifyConfigured()) return <div className="notice">Connecte d'abord Shopify (voir Réglages).</div>;
  const products = await fetchProducts();
  const values: Record<"parfum" | "couleur", Map<string, string>> = { parfum: new Map(), couleur: new Map() };
  for (const p of products) for (const v of p.variants) for (const o of v.options) {
    const k = optionKind(o.name);
    if (k && !values[k].has(norm(o.value))) values[k].set(norm(o.value), o.value.trim());
  }
  const current = new Map((await sql`SELECT kind, value, material_id FROM option_map`).map((r) => [`${r.kind}:${norm(r.value)}`, r.material_id as number]));
  const materials = await getMaterials();

  const block = (kind: "parfum" | "couleur", title: string, cat: string) => {
    const list = [...values[kind].values()].sort((a, b) => a.localeCompare(b, "fr"));
    const choices = materials.filter((m) => m.category === cat);
    return (
      <div className="card">
        <div className="h2" style={{ fontSize: 16 }}>{title}</div>
        {choices.length === 0 && <div className="notice" style={{ marginTop: 8 }}>Ajoute d'abord tes {cat === "Parfum" ? "parfums" : "colorants"} dans le stock (catégorie « {cat} »).</div>}
        <div className="lines">
          {list.map((v) => (
            <label key={v} className="row">
              <span style={{ fontSize: 14, fontWeight: 500 }}>{v}</span>
              <select className="input" style={{ maxWidth: 200 }} name={`map:${kind}:${v}`} defaultValue={current.get(`${kind}:${norm(v)}`) ?? ""}>
                <option value="">— non relié —</option>
                {choices.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      <Link href="/bougies" className="back"><IconBack size={18} />Mes bougies</Link>
      <h1 className="title">Parfums & couleurs</h1>
      <div className="sub">Relie chaque parfum et chaque couleur de ta boutique à la matière de ton stock. Exemple : « Vanille des Îles » → ton flacon de parfum vanille.</div>
      {ok && <div className="success">Enregistré ✓</div>}
      <form action={saveOptionMap} className="stack">
        {block("parfum", "Parfums", "Parfum")}
        {block("couleur", "Couleurs", "Colorant")}
        <button className="btn block">Enregistrer</button>
      </form>
    </>
  );
}
