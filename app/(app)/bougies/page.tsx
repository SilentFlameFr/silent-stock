import Link from "next/link";
import { sql } from "@/lib/db";
import { fetchProducts, shopifyConfigured } from "@/lib/shopify";
import { recipeKey } from "@/lib/stock";

export default async function Bougies({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  if (!shopifyConfigured()) {
    return (
      <>
        <h1 className="title">Mes bougies</h1>
        <div className="notice">Shopify n'est pas encore connecté. Ajoute les variables Shopify dans Vercel (voir Réglages).</div>
      </>
    );
  }
  let products;
  try {
    products = (await fetchProducts()).filter((p) => p.status === "ACTIVE");
  } catch (e: any) {
    return (<><h1 className="title">Mes bougies</h1><div className="notice">{e.message}</div></>);
  }
  const recipes = new Set((await sql`SELECT product_id FROM recipes`).map((r) => r.product_id as string));
  const reserved = await sql`SELECT l.product_id, sum(l.unfulfilled)::int AS n FROM order_lines l JOIN orders o ON o.id = l.order_id
                             WHERE o.status <> 'cancelled' AND l.unfulfilled > 0 GROUP BY l.product_id`;
  const resMap = new Map(reserved.map((r) => [r.product_id as string, r.n as number]));
  const types = [...new Set(products.map((p) => p.productType || "Autre"))].sort();
  const shown = type ? products.filter((p) => (p.productType || "Autre") === type) : products;

  return (
    <>
      <h1 className="title">Stock</h1>
      <div className="seg">
        <Link href="/stock">Matières premières</Link>
        <Link href="/bougies" className="on">Mes bougies</Link>
      </div>
      <div className="row">
        <div className="small ok">✓ Shopify · {products.length} produits en ligne</div>
        <Link href="/correspondances" className="small warn" style={{ fontWeight: 600 }}>Parfums & couleurs →</Link>
      </div>
      <div className="chips">
        <Link href="/bougies" className={`chip ${!type ? "on" : ""}`}>Tout</Link>
        {types.map((t) => <Link key={t} href={`/bougies?type=${encodeURIComponent(t)}`} className={`chip ${type === t ? "on" : ""}`}>{t}</Link>)}
      </div>
      <div className="list">
        {shown.map((p) => {
          const keys = [...new Set(p.variants.map((v) => recipeKey(p.id, v.options)))];
          const done = keys.filter((k) => recipes.has(k)).length;
          const res = resMap.get(p.id) ?? 0;
          return (
            <Link key={p.id} href={`/bougies/${encodeURIComponent(p.id)}`} className="item">
              <div className="grow">
                <div className="name">{p.title}</div>
                <div className="meta">{p.variants.length} déclinaison{p.variants.length > 1 ? "s" : ""} · dès {Number(p.price).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className={`badge ${done === keys.length ? "ok" : "warn"}`}>{done === keys.length ? "Recette ✓" : `Recette ${done}/${keys.length}`}</div>
                {res > 0 && <div className="badge warn">{res} en commande</div>}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
