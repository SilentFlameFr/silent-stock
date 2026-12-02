const API_VERSION = "2026-10";

let cachedToken: { value: string; expires: number } | null = null;

export function shopifyConfigured(): boolean {
  return Boolean(
    process.env.SHOPIFY_STORE_DOMAIN &&
      (process.env.SHOPIFY_ADMIN_TOKEN || (process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET))
  );
}

function domain(): string {
  return (process.env.SHOPIFY_STORE_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
}

async function accessToken(): Promise<string> {
  if (process.env.SHOPIFY_ADMIN_TOKEN) return process.env.SHOPIFY_ADMIN_TOKEN;
  if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.value;
  const res = await fetch(`https://${domain()}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.SHOPIFY_CLIENT_ID || "",
      client_secret: process.env.SHOPIFY_CLIENT_SECRET || "",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Shopify : connexion refusée (${res.status}). Vérifie l'identifiant et le secret.`);
  const j = await res.json();
  cachedToken = { value: j.access_token, expires: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return cachedToken.value;
}

export async function shopifyGql<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  if (!shopifyConfigured()) throw new Error("Shopify n'est pas encore connecté (variables manquantes dans Vercel).");
  const res = await fetch(`https://${domain()}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": await accessToken() },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Shopify : erreur ${res.status}`);
  const j = await res.json();
  if (j.errors) throw new Error("Shopify : " + JSON.stringify(j.errors).slice(0, 300));
  return j.data as T;
}

export type ShopifyVariant = { id: string; title: string; sku: string | null; inventoryQuantity: number | null; options: { name: string; value: string }[] };
export type ShopifyProduct = { id: string; title: string; status: string; productType: string; price: string; variants: ShopifyVariant[] };

export async function fetchProducts(): Promise<ShopifyProduct[]> {
  const out: ShopifyProduct[] = [];
  let after: string | null = null;
  for (let page = 0; page < 10; page++) {
    const d: any = await shopifyGql(
      `query($after: String) {
        products(first: 50, after: $after, sortKey: TITLE) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id title status productType
            priceRangeV2 { minVariantPrice { amount } }
            variants(first: 100) { nodes { id title sku inventoryQuantity selectedOptions { name value } } }
          }
        }
      }`,
      { after }
    );
    for (const p of d.products.nodes) {
      out.push({
        id: p.id,
        title: p.title,
        status: p.status,
        productType: p.productType || "",
        price: p.priceRangeV2?.minVariantPrice?.amount ?? "0",
        variants: p.variants.nodes.map((v: any) => ({
          id: v.id, title: v.title, sku: v.sku, inventoryQuantity: v.inventoryQuantity, options: v.selectedOptions || [],
        })),
      });
    }
    if (!d.products.pageInfo.hasNextPage) break;
    after = d.products.pageInfo.endCursor;
  }
  return out;
}

export type ShopifyOrder = {
  id: string; name: string; createdAt: string; status: "open" | "fulfilled" | "cancelled";
  lines: { id: string; productId: string | null; title: string; variantTitle: string | null; options: { name: string; value: string }[]; quantity: number; unfulfilled: number }[];
};

export async function fetchRecentOrders(days = 60): Promise<ShopifyOrder[]> {
  const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const out: ShopifyOrder[] = [];
  let after: string | null = null;
  for (let page = 0; page < 8; page++) {
    const d: any = await shopifyGql(
      `query($after: String, $q: String) {
        orders(first: 50, after: $after, sortKey: CREATED_AT, reverse: true, query: $q) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id name createdAt cancelledAt displayFulfillmentStatus
            lineItems(first: 50) {
              nodes {
                id title variantTitle currentQuantity unfulfilledQuantity
                product { id }
                variant { selectedOptions { name value } }
              }
            }
          }
        }
      }`,
      { after, q: `created_at:>=${since}` }
    );
    for (const o of d.orders.nodes) {
      out.push({
        id: o.id,
        name: o.name,
        createdAt: o.createdAt,
        status: o.cancelledAt ? "cancelled" : o.displayFulfillmentStatus === "FULFILLED" ? "fulfilled" : "open",
        lines: o.lineItems.nodes.map((l: any) => ({
          id: l.id,
          productId: l.product?.id ?? null,
          title: l.title,
          variantTitle: l.variantTitle,
          options: l.variant?.selectedOptions ?? [],
          quantity: Number(l.currentQuantity ?? 0),
          unfulfilled: Number(l.unfulfilledQuantity ?? 0),
        })),
      });
    }
    if (!d.orders.pageInfo.hasNextPage) break;
    after = d.orders.pageInfo.endCursor;
  }
  return out;
}

export async function registerWebhooks(callbackUrl: string): Promise<string[]> {
  const topics = ["ORDERS_CREATE", "ORDERS_UPDATED", "ORDERS_FULFILLED", "ORDERS_CANCELLED"];
  const msgs: string[] = [];
  for (const topic of topics) {
    const d: any = await shopifyGql(
      `mutation($topic: WebhookSubscriptionTopic!, $url: String!) {
        webhookSubscriptionCreate(topic: $topic, webhookSubscription: { uri: $url, format: JSON }) {
          webhookSubscription { id }
          userErrors { message }
        }
      }`,
      { topic, url: callbackUrl }
    );
    const errs = d.webhookSubscriptionCreate.userErrors as { message: string }[];
    msgs.push(errs.length ? `${topic} : ${errs.map((e) => e.message).join(", ")}` : `${topic} : ok`);
  }
  return msgs;
}
