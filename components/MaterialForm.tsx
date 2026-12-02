import { saveMaterial } from "@/app/actions";
import { CATEGORIES, UNITS, type Material } from "@/lib/data";

export default function MaterialForm({ m, barcode }: { m?: Material | null; barcode?: string }) {
  return (
    <form action={saveMaterial} className="form card">
      {m && <input type="hidden" name="id" value={m.id} />}
      <label className="field">Nom<input className="input" name="name" defaultValue={m?.name} required placeholder="ex. Parfum Vanille 150 mL" /></label>
      <div className="grid2">
        <label className="field">Catégorie
          <select className="input" name="category" defaultValue={m?.category ?? "Parfum"}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">Unité
          <select className="input" name="unit" defaultValue={m?.unit ?? "g"}>
            {UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
        </label>
      </div>
      {!m && <label className="field">Quantité actuelle<input className="input" name="quantity" inputMode="decimal" placeholder="0" /></label>}
      <div className="grid2">
        <label className="field">Seuil d'alerte<input className="input" name="threshold" inputMode="decimal" defaultValue={m?.threshold ?? ""} placeholder="ex. 100" /></label>
        <label className="field">Prix par unité (€)<input className="input" name="unit_cost" inputMode="decimal" defaultValue={m?.unit_cost ?? ""} placeholder="ex. 0,15" /></label>
      </div>
      <label className="field">Fournisseur<input className="input" name="supplier" defaultValue={m?.supplier ?? ""} placeholder="ex. Terre de Bougies" /></label>
      <div className="grid2">
        <label className="field">Réf. fournisseur<input className="input" name="sku" defaultValue={m?.sku ?? ""} placeholder="ex. PB-1413203-150" /></label>
        <label className="field">Code-barres<input className="input" name="barcode" defaultValue={m?.barcode ?? barcode ?? ""} placeholder="scanné ou tapé" /></label>
      </div>
      <button className="btn block">{m ? "Enregistrer" : "Ajouter au stock"}</button>
    </form>
  );
}
