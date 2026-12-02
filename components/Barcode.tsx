"use client";

import { useEffect, useRef } from "react";

export default function Barcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    import("jsbarcode").then(({ default: JsBarcode }) => {
      if (ref.current) JsBarcode(ref.current, value, { format: "CODE128", width: 2, height: 60, fontSize: 14, margin: 6 });
    });
  }, [value]);
  return <svg ref={ref} role="img" aria-label={`Code-barres ${value}`} />;
}

export function PrintButton() {
  return <button className="btn block noprint" onClick={() => window.print()}>Imprimer</button>;
}
