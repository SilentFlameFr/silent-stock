import { redirect } from "next/navigation";
import { sql } from "@/lib/db";

export default async function ScanResult({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const code = ((await searchParams).code ?? "").trim();
  if (!code) redirect("/scan");
  const internal = /^SS-(\d+)$/i.exec(code);
  const rows = internal
    ? await sql`SELECT id FROM materials WHERE id = ${Number(internal[1])} AND archived = FALSE`
    : await sql`SELECT id FROM materials WHERE archived = FALSE AND (lower(barcode) = lower(${code}) OR lower(sku) = lower(${code})) LIMIT 1`;
  if (rows[0]) redirect(`/stock/${rows[0].id}?scan=1`);
  redirect(`/stock/new?code=${encodeURIComponent(code)}`);
}
