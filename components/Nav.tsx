"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHome, IconBox, IconScan, IconFlame, IconBag } from "./icons";

export default function Nav() {
  const p = usePathname();
  const on = (href: string) => (href === "/" ? p === "/" : p.startsWith(href)) ? "on" : "";
  return (
    <nav className="nav">
      <div className="inner">
        <Link href="/" className={on("/")}><IconHome />Accueil</Link>
        <Link href="/stock" className={on("/stock")}><IconBox />Stock</Link>
        <Link href="/scan" className="scan" aria-label="Scanner"><IconScan size={26} /></Link>
        <Link href="/bougies" className={on("/bougies")}><IconFlame />Bougies</Link>
        <Link href="/commandes" className={on("/commandes")}><IconBag />Commandes</Link>
      </div>
    </nav>
  );
}
