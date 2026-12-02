import Link from "next/link";
import { notFound } from "next/navigation";
import { getMaterial } from "@/lib/data";
import Barcode, { PrintButton } from "@/components/Barcode";
import { IconBack } from "@/components/icons";

export default async function LabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMaterial(Number(id));
  if (!m) notFound();
  const code = m.barcode || m.sku || `SS-${m.id}`;
  return (
    <>
      <Link href={`/stock/${m.id}`} className="back noprint"><IconBack size={18} />{m.name}</Link>
      <h1 className="title noprint">Étiquette</h1>
      <div className="card" style={{ textAlign: "center", border: "1px dashed var(--chip)" }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{m.name}</div>
        <div className="small">{m.category} · Silent Flame</div>
        <Barcode value={code} />
      </div>
      <div className="sub noprint">Scanne ce code avec Silent Stock pour retrouver directement cette matière.</div>
      <PrintButton />
    </>
  );
}
