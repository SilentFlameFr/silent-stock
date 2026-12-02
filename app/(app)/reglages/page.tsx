import Link from "next/link";
import { shopifyConfigured } from "@/lib/shopify";
import { connectWebhooks, logout, syncNow } from "@/app/actions";
import { IconBack } from "@/components/icons";

export default async function Reglages({ searchParams }: { searchParams: Promise<{ wh?: string }> }) {
  const { wh } = await searchParams;
  const ok = shopifyConfigured();
  const canWebhook = Boolean(process.env.SHOPIFY_CLIENT_SECRET || process.env.SHOPIFY_WEBHOOK_SECRET);
  return (
    <>
      <Link href="/" className="back"><IconBack size={18} />Accueil</Link>
      <h1 className="title">Réglages</h1>

      <div className="card stack">
        <div className="row">
          <div className="h2" style={{ fontSize: 16 }}>Shopify</div>
          <span className={`badge ${ok ? "ok" : "bad"}`}>{ok ? "Connecté" : "Non connecté"}</span>
        </div>
        {!ok && <div className="sub">Ajoute SHOPIFY_STORE_DOMAIN et le jeton (ou l'identifiant + le secret) dans Vercel &gt; Settings &gt; Environment Variables, puis redéploie.</div>}
        {ok && (
          <>
            <form action={syncNow}><button className="btn ghost block">Synchroniser les commandes maintenant</button></form>
            <div className="sub">Mise à jour instantanée : Shopify prévient Silent Stock à chaque commande. À faire une seule fois.</div>
            {canWebhook ? (
              <form action={connectWebhooks}><button className="btn block">Activer la mise à jour instantanée</button></form>
            ) : (
              <div className="notice">Pour l'activer, ajoute aussi SHOPIFY_CLIENT_SECRET dans Vercel.</div>
            )}
            {wh && <div className="success" style={{ fontSize: 13 }}>{wh}</div>}
          </>
        )}
        <Link href="/correspondances" className="btn ghost block">Parfums & couleurs</Link>
      </div>

      <form action={logout}><button className="btn danger block">Se déconnecter</button></form>
    </>
  );
}
