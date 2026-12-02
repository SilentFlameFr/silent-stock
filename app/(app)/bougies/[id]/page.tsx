import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, num } from "@/lib/db";
import { fetchProducts } from "@/lib/shopify";
import { recipeKey, recipeLabel, optionKind, norm } from "@/lib/stock";
import { getMaterials, fmt } from "@/lib/data";
import { saveRecipe } from "@/app/actions";
import { IconBack } from "@/components/icons";

export default async function ProductRecipe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const id = decodeURIComponent((await params).id);
  const { ok } = await searchParams;
  const p = (await fetchProducts()).find((x) => x.id === id);
  if (!p) notFound();
  const materials = await getMaterials();
  const keys = [...new Set(p.variants.map((v) => recipeKey(p.id, v.options)))];
  const saved = new Map((await sql`SELECT * FROM recipes WHERE product_id LIKE ${p.id + "%"}`).map((r) => [r.product_id as string, r]));
  const scents = [...new Set(p.variants.flatMap((v) => v.options.filter((o) => optionKind(o.name) === "parfum").map((o) => o.value)))];
  const colors = [...new Set(p.variants.flatMap((v) => v.options.filter((o) => optionKind(o.name) === "couleur").map((o) => o.value)))];
  const mapped = new Set((await sql`SELECT kind, value FROM option_map WHERE material_id IS NOT NULL`).map((r) => `${r.kind}:${norm(r.value)}`));
  const missing = [...scents.filter((s) => !mapped.has("parfum:" + norm(s))), ...colors.filter((c) => !mapped.has("couleur:" + norm(c)))];

  const opts = (cats: string[]) => materials.filter((m) => cats.includes(m.category));
  const Select = ({ name, cats, value }: { name: string; cats: string[]; value: number | null }) => (
    <select className="input" name={name} defaultValue={value ?? ""}>
      <option value="">— aucune —</option>
      {(opts(cats).length ? opts(cats) : materials).map((m) => <option key={m.id} value={m.id}>{m.name} ({fmt(m.quantity, m.unit)})</option>)}
    </select>
  );

  return (
    <>
      <Link href="/bougies" className="back"><IconBack size={18} />Mes bougies</Link>
      <div>
        <div className="small" style={{ color: "var(--gold)", fontWeight: 600 }}>{p.productType || "Produit"} · {p.variants.length} déclinaisons</div>
        <h1 className="title">{p.title}</h1>
      </div>
      {ok && <div className="success">Recette enregistrée ✓</div>}
      <div className="sub">Quand une commande de ce produit passe en « Traitée » sur Shopify, Silent Stock retire ces quantités. Le parfum et le colorant suivent la déclinaison vendue.</div>
      {missing.length > 0 && (
        <Link href="/correspondances" className="notice">
          À relier à ton stock : {missing.join(", ")} → <b>Parfums & couleurs</b>
        </Link>
      )}

      {keys.map((k) => {
        const r = saved.get(k);
        return (
          <form key={k} action={saveRecipe} className="card form">
            <input type="hidden" name="key" value={k} />
            <input type="hidden" name="title" value={recipeLabel(k, p.title)} />
            <input type="hidden" name="productId" value={p.id} />
            <div className="row">
              <div className="h2" style={{ fontSize: 16 }}>{recipeLabel(k, p.title)}</div>
              <span className={`badge ${r ? "ok" : "warn"}`}>{r ? "✓" : "à remplir"}</span>
            </div>
            <div className="grid2">
              <label className="field">Cire<Select name="wax_material_id" cats={["Cire"]} value={r?.wax_material_id ?? null} /></label>
              <label className="field">Grammes de cire<input className="input num" name="wax_g" inputMode="decimal" defaultValue={r ? num(r.wax_g) || "" : ""} placeholder="g" /></label>
            </div>
            <div className="grid2">
              <label className="field">Parfum (% de la cire)<input className="input num" name="perfume_pct" inputMode="decimal" defaultValue={r ? num(r.perfume_pct) || "" : ""} placeholder="%" /></label>
              <label className="field">Colorant (g)<input className="input num" name="dye_g" inputMode="decimal" defaultValue={r ? num(r.dye_g) || "" : ""} placeholder="g" /></label>
            </div>
            <div className="grid2">
              <label className="field">Mèche<Select name="wick_material_id" cats={["Mèche"]} value={r?.wick_material_id ?? null} /></label>
              <label className="field">Nb de mèches<input className="input num" name="wick_count" inputMode="decimal" defaultValue={r ? num(r.wick_count) || "" : ""} placeholder="1" /></label>
            </div>
            <label className="field">Contenant / emballage (1 par article)<Select name="container_material_id" cats={["Contenant", "Emballage", "Moule"]} value={r?.container_material_id ?? null} /></label>
            <button className="btn block">Enregistrer la recette</button>
          </form>
        );
      })}
    </>
  );
}
