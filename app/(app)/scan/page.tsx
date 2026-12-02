import Scanner from "@/components/Scanner";

export default function ScanPage() {
  return (
    <>
      <h1 className="title">Scanner</h1>
      <div className="sub">Vise le code-barres ou le QR code d'un produit.</div>
      <Scanner />
      <form action="/scan/resultat" className="card form">
        <label className="field">Ou tape le code / la référence
          <input className="input" name="code" required placeholder="ex. PB-1413203-150" autoCapitalize="characters" />
        </label>
        <button className="btn ghost block">Chercher</button>
      </form>
    </>
  );
}
