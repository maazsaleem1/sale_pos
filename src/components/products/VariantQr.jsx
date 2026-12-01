"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";

export function VariantQr({ barcode, label, size = 140, showPrint = true }) {
  const [dataUrl, setDataUrl] = useState("");
  const [readyFor, setReadyFor] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!barcode) return undefined;

    QRCode.toDataURL(String(barcode), {
      width: Math.max(size, 180),
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (cancelled) return;
        setDataUrl(url);
        setReadyFor(String(barcode));
      })
      .catch(() => {
        if (cancelled) return;
        setDataUrl("");
        setReadyFor("");
      });

    return () => {
      cancelled = true;
    };
  }, [barcode, size]);

  if (!barcode) {
    return <p className="text-xs text-muted-foreground">No barcode yet</p>;
  }

  const shown = readyFor === String(barcode) ? dataUrl : "";

  function printLabel() {
    if (!shown) return;

    // Compact sticker for hanger / piece (~32×45mm)
    const html = `<!doctype html><html><head><title>${label || barcode}</title>
      <style>
        @page { size: 32mm 45mm; margin: 1.5mm; }
        * { box-sizing: border-box; }
        html, body {
          margin: 0;
          padding: 0;
          width: 32mm;
          height: 45mm;
          font-family: system-ui, sans-serif;
          text-align: center;
          overflow: hidden;
        }
        .wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          padding: 1mm;
        }
        img {
          width: 22mm;
          height: 22mm;
          display: block;
        }
        .name {
          font-size: 7pt;
          font-weight: 600;
          line-height: 1.15;
          margin-top: 1.2mm;
          max-width: 28mm;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .code {
          font-size: 6pt;
          letter-spacing: 0.02em;
          margin-top: 0.6mm;
          max-width: 28mm;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      </style></head><body>
      <div class="wrap">
        <img src="${shown}" alt="QR" />
        <div class="name">${label || ""}</div>
        <div class="code">${barcode}</div>
      </div>
      </body></html>`;

    const iframe = document.createElement("iframe");
    iframe.setAttribute(
      "style",
      "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden",
    );
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const win = iframe.contentWindow;
    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 500);
    };

    const img = doc.querySelector("img");
    const doPrint = () => {
      try {
        win.focus();
        win.print();
      } finally {
        cleanup();
      }
    };

    if (img && !img.complete) {
      img.onload = doPrint;
      img.onerror = doPrint;
      setTimeout(doPrint, 800);
    } else {
      setTimeout(doPrint, 50);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shown}
          alt={barcode}
          width={size}
          height={size}
          className="rounded-md border border-border bg-white p-1"
        />
      ) : (
        <div
          className="animate-pulse rounded-md bg-muted"
          style={{ width: size, height: size }}
        />
      )}
      <p className="font-mono text-xs tracking-wide tabular-nums" dir="ltr">
        {barcode}
      </p>
      {showPrint && shown ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            printLabel();
          }}
        >
          Print QR
        </Button>
      ) : null}
    </div>
  );
}
