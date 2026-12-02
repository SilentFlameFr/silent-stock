import Link from "next/link";
import { notFound } from "next/navigation";
import { getMaterial } from "@/lib/data";
import MaterialForm from "@/components/MaterialForm";
import { IconBack } from "@/components/icons";

export default async function EditMaterial({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMaterial(Number(id));
  if (!m) notFound();
  return (
    <>
      <Link href={`/stock/${m.id}`} className="back"><IconBack size={18} />{m.name}</Link>
      <h1 className="title">Modifier</h1>
      <MaterialForm m={m} />
    </>
  );
}
