"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Reader = typeof import("zxing-wasm/reader");

let readerPromise: Promise<Reader> | null = null;
function loadReader(): Promise<Reader> {
  if (!readerPromise) {
    readerPromise = import("zxing-wasm/reader").then((m) => {
      m.prepareZXingModule({
        overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path) },
      });
      return m;
    });
  }
  return readerPromise;
}

const OPTIONS = { tryHarder: true, tryRotate: true, maxNumberOfSymbols: 1, formats: ["AllLinear", "QRCode", "DataMatrix"] } as const;

async function decode(reader: Reader, data: ImageData): Promise<string | null> {
  const res = await reader.readBarcodes(data, OPTIONS as any);
  const hit = res.find((r) => r.isValid && r.text);
  return hit ? hit.text : null;
}

/** Essaie plusieurs angles : utile pour un code pris en biais ou sur un flacon arrondi. */
async function decodeRotations(reader: Reader, source: CanvasImageSource, w: number, h: number): Promise<string | null> {
  const scale = Math.min(1, 1600 / Math.max(w, h));
  const W = Math.round(w * scale), H = Math.round(h * scale);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  for (const deg of [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40, 90]) {
    const rad = (deg * Math.PI) / 180;
    const cw = Math.ceil(Math.abs(W * Math.cos(rad)) + Math.abs(H * Math.sin(rad)));
    const ch = Math.ceil(Math.abs(W * Math.sin(rad)) + Math.abs(H * Math.cos(rad)));
    canvas.width = cw; canvas.height = ch;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cw, ch);
    ctx.translate(cw / 2, ch / 2); ctx.rotate(rad);
    ctx.drawImage(source, -W / 2, -H / 2, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const text = await decode(reader, ctx.getImageData(0, 0, cw, ch));
    if (text) return text;
  }
  return null;
}

export default function Scanner() {
  const video = useRef<HTMLVideoElement>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const done = useRef(false);

  const found = (text: string) => {
    if (done.current) return;
    done.current = true;
    if (navigator.vibrate) navigator.vibrate(80);
    router.push(`/scan/resultat?code=${encodeURIComponent(text.trim())}`);
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    (async () => {
      try {
        const reader = await loadReader();
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        const track = stream.getVideoTracks()[0];
        try { await track.applyConstraints({ advanced: [{ focusMode: "continuous" } as any] }); } catch {}
        const v = video.current;
        if (!v || stopped) return;
        v.srcObject = stream;
        await v.play().catch(() => {});

        const tick = async () => {
          if (stopped || done.current) return;
          const w = v.videoWidth, h = v.videoHeight;
          if (w && h) {
            // On lit la bande du milieu de l'image (là où est le repère), en pleine résolution.
            const bandH = Math.round(h * 0.5);
            canvas.width = w; canvas.height = bandH;
            ctx.drawImage(v, 0, (h - bandH) / 2, w, bandH, 0, 0, w, bandH);
            const text = await decode(reader, ctx.getImageData(0, 0, w, bandH)).catch(() => null);
            if (text) return found(text);
          }
          timer = setTimeout(tick, 120);
        };
        tick();
      } catch (e: any) {
        setError(
          e?.name === "NotAllowedError"
            ? "L'accès à la caméra est refusé. Autorise-le dans Réglages > Safari > Caméra, puis recharge la page."
            : "Impossible d'ouvrir la caméra. Utilise « Prendre une photo » ou tape le code en dessous."
        );
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const reader = await loadReader();
      const bmp = await createImageBitmap(file);
      const text = await decodeRotations(reader, bmp, bmp.width, bmp.height);
      if (text) found(text);
      else setError("Code non lu sur la photo. Rapproche-toi, mets le code bien à plat et éclairé, puis réessaie.");
    } catch {
      setError("Impossible de lire la photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div style={{ position: "relative" }}>
        <video ref={video} className="video" muted playsInline autoPlay />
        <div aria-hidden="true" style={{ position: "absolute", left: "8%", right: "8%", top: "25%", bottom: "25%", border: "2px solid rgba(255,255,255,.85)", borderRadius: 14 }} />
        <div aria-hidden="true" style={{ position: "absolute", left: "10%", right: "10%", top: "50%", height: 2, background: "#C9A54A" }} />
      </div>
      <div className="small" style={{ textAlign: "center" }}>Tiens le code-barres <b>à l'horizontale</b> dans le cadre, à 10–15 cm.</div>
      <label className="btn ghost block" style={{ cursor: "pointer" }}>
        {busy ? "Lecture de la photo…" : "Prendre une photo du code"}
        <input type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => onPhoto(e.target.files?.[0])} />
      </label>
      {error && <div className="notice">{error}</div>}
    </div>
  );
}
