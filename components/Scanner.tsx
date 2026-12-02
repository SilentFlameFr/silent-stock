"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function Scanner() {
  const video = useRef<HTMLVideoElement>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    let controls: { stop: () => void } | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        if (!video.current || cancelled) return;
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } }, audio: false },
          video.current,
          (result) => {
            if (result && !done.current) {
              done.current = true;
              if (navigator.vibrate) navigator.vibrate(80);
              controls?.stop();
              router.push(`/scan/resultat?code=${encodeURIComponent(result.getText())}`);
            }
          }
        );
      } catch (e: any) {
        setError(
          e?.name === "NotAllowedError"
            ? "L'accès à la caméra est refusé. Autorise-le dans Réglages > Safari > Caméra, puis recharge la page."
            : "Impossible d'ouvrir la caméra. Tu peux taper le code en dessous."
        );
      }
    })();
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [router]);

  return (
    <div className="stack">
      <video ref={video} className="video" muted playsInline autoPlay />
      {error && <div className="notice">{error}</div>}
    </div>
  );
}
