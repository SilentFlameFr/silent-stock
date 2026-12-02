import { createHmac, timingSafeEqual } from "crypto";
import { syncOrders } from "@/lib/stock";

export const maxDuration = 60;

/** Shopify prévient ici à chaque commande créée, modifiée, traitée ou annulée. */
export async function POST(req: Request) {
  const body = await req.text();
  const secret = process.env.SHOPIFY_CLIENT_SECRET || process.env.SHOPIFY_WEBHOOK_SECRET || "";
  const sig = req.headers.get("x-shopify-hmac-sha256") || "";
  if (!secret) return new Response("Secret manquant", { status: 500 });
  const digest = createHmac("sha256", secret).update(body, "utf8").digest("base64");
  const a = Buffer.from(digest);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("Signature invalide", { status: 401 });
  try {
    await syncOrders();
  } catch (e) {
    console.error(e);
  }
  return new Response("ok");
}
