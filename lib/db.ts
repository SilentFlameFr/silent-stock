import { neon } from "@neondatabase/serverless";

type Row = Record<string, any>;
type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>;

let client: Sql | null = null;
let schemaReady: Promise<void> | null = null;

function raw(): Sql {
  if (!client) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL manquant : ajoute la base Neon dans Vercel > Storage.");
    client = neon(url) as unknown as Sql;
  }
  return client;
}

async function ensureSchema() {
  const s = raw();
  await s`CREATE TABLE IF NOT EXISTS materials (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Autre',
    unit TEXT NOT NULL DEFAULT 'pièce',
    quantity NUMERIC NOT NULL DEFAULT 0,
    threshold NUMERIC,
    unit_cost NUMERIC,
    supplier TEXT,
    sku TEXT,
    barcode TEXT,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await s`CREATE TABLE IF NOT EXISTS movements (
    id SERIAL PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    delta NUMERIC NOT NULL,
    kind TEXT NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await s`CREATE TABLE IF NOT EXISTS recipes (
    product_id TEXT PRIMARY KEY,
    product_title TEXT NOT NULL,
    wax_material_id INTEGER REFERENCES materials(id) ON DELETE SET NULL,
    wax_g NUMERIC,
    perfume_pct NUMERIC,
    dye_g NUMERIC,
    wick_material_id INTEGER REFERENCES materials(id) ON DELETE SET NULL,
    wick_count NUMERIC,
    container_material_id INTEGER REFERENCES materials(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await s`CREATE TABLE IF NOT EXISTS option_map (
    kind TEXT NOT NULL,
    value TEXT NOT NULL,
    material_id INTEGER REFERENCES materials(id) ON DELETE CASCADE,
    PRIMARY KEY (kind, value)
  )`;
  await s`CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await s`CREATE TABLE IF NOT EXISTS order_lines (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT,
    product_title TEXT NOT NULL,
    variant_title TEXT,
    options JSONB NOT NULL DEFAULT '[]',
    quantity INTEGER NOT NULL,
    unfulfilled INTEGER NOT NULL,
    deducted INTEGER NOT NULL DEFAULT 0,
    missing_recipe BOOLEAN NOT NULL DEFAULT FALSE
  )`;
  await s`CREATE TABLE IF NOT EXISTS inventories (
    id SERIAL PRIMARY KEY,
    label TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at TIMESTAMPTZ
  )`;
  await s`CREATE TABLE IF NOT EXISTS inventory_counts (
    inventory_id INTEGER NOT NULL REFERENCES inventories(id) ON DELETE CASCADE,
    material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    expected NUMERIC NOT NULL,
    counted NUMERIC,
    PRIMARY KEY (inventory_id, material_id)
  )`;
  await s`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  )`;
}

/** Requête SQL (crée les tables au premier appel). */
export const sql: Sql = async (strings, ...values) => {
  if (!schemaReady) schemaReady = ensureSchema().catch((e) => { schemaReady = null; throw e; });
  await schemaReady;
  return raw()(strings, ...values);
};

export const num = (v: unknown): number => (v === null || v === undefined || v === "" ? 0 : Number(v));
export const numOrNull = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : Number(v));

export async function getSetting(key: string): Promise<string | null> {
  const r = await sql`SELECT value FROM settings WHERE key = ${key}`;
  return r[0]?.value ?? null;
}
export async function setSetting(key: string, value: string) {
  await sql`INSERT INTO settings (key, value) VALUES (${key}, ${value})
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
}
