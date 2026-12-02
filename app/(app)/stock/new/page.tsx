import Link from "next/link";
import MaterialForm from "@/components/MaterialForm";
import { IconBack } from "@/components/icons";

export default async function NewMaterial({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <>
      <Link href="/stock" className="back"><IconBack size={18} />Stock</Link>
      <h1 className="title">Nouvelle matière</h1>
      {code && <div className="notice">Code scanné inconnu : {code}. Remplis la fiche pour l'enregistrer.</div>}
      <MaterialForm barcode={code} />
    </>
  );
}
