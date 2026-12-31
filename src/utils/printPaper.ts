/**
 * Print ONLY a paper stack container using a clean, isolated hidden iframe.
 * Avoids app-shell grid/sidebar compression, blank leading pages, and browser
 * print quirks while preserving exact Bengali fonts, KaTeX math, watermarks,
 * margins, and multi-page breaks.
 */
export interface IsolatedPrintOptions {
  element: HTMLElement;
  paperSize: "A4" | "Letter" | "Legal" | "A5";
  pageMarginMm: number;
  title?: string;
  onAfterPrint?: () => void;
}

const PAPER_WIDTH_PX: Record<IsolatedPrintOptions["paperSize"], number> = {
  A4: 794,
  Letter: 816,
  Legal: 816,
  A5: 559,
};

export function printElementCleanly({
  element,
  paperSize,
  pageMarginMm,
  title = "প্রশ্নপত্র",
  onAfterPrint,
}: IsolatedPrintOptions): Promise<boolean> {
  return new Promise((resolve) => {
    // Remove any stale print iframe
    const existing = document.getElementById("ishkool-print-iframe");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "ishkool-print-iframe";
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "1px";
    iframe.style.height = "1px";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";

    // Clone only the question paper sheets and strip non-print UI
    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(".print\\:hidden, .no-print, button").forEach((el) => el.remove());

    clone.querySelectorAll<HTMLElement>("[data-page-wrapper]").forEach((wrap) => {
      wrap.style.margin = "0";
      wrap.style.padding = "0";
      wrap.style.width = "100%";
    });

    const sheets = clone.querySelectorAll<HTMLElement>(".question-paper-sheet");
    const totalSheets = sheets.length;
    sheets.forEach((sheet, idx) => {
      sheet.style.boxShadow = "none";
      sheet.style.border = "none";
      sheet.style.borderRadius = "0";
      sheet.style.margin = "0 auto";
      sheet.style.width = "100%";
      sheet.style.maxWidth = "100%";
      sheet.style.boxSizing = "border-box";
      sheet.style.background = "#ffffff";
      sheet.style.color = "#0f172a";
      sheet.style.padding = `${pageMarginMm}mm`;
      sheet.style.position = "relative";
      if (idx < totalSheets - 1) {
        sheet.setAttribute("data-page-break", "true");
        sheet.style.pageBreakAfter = "always";
        sheet.style.breakAfter = "page";
      } else {
        sheet.setAttribute("data-last-page", "true");
        sheet.style.pageBreakAfter = "avoid";
        sheet.style.breakAfter = "avoid";
      }
    });

    // Gather live stylesheets (external CSS links + inline <style> tags)
    const headNodes: string[] = [];
    document.head.querySelectorAll('link[rel="stylesheet"]').forEach((node) => {
      const href = (node as HTMLLinkElement).href;
      if (href) {
        headNodes.push(`<link rel="stylesheet" href="${href.replace(/"/g, "&quot;")}" />`);
      }
    });
    document.head.querySelectorAll("style").forEach((node) => {
      if ((node as HTMLElement).id === "ishkool-dynamic-page-style") return;
      headNodes.push(`<style>${node.textContent || ""}</style>`);
    });

    const safeTitle = title.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const targetWidthPx = PAPER_WIDTH_PX[paperSize] || 794;

    const printStyle = `
      <style>
        @page {
          size: ${paperSize} portrait;
          margin: 0mm;
        }
        *, *::before, *::after {
          box-sizing: border-box !important;
        }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          height: auto !important;
          overflow-x: hidden !important;
          background: #ffffff !important;
          color: #0f172a !important;
          -webkit-text-size-adjust: 100% !important;
          text-size-adjust: 100% !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          -webkit-font-smoothing: antialiased !important;
          text-rendering: geometricPrecision !important;
        }
        .print-container {
          display: block !important;
          width: 100% !important;
          max-width: min(100%, ${targetWidthPx}px) !important;
          margin: 0 auto !important;
          padding: 0 !important;
          gap: 0 !important;
          overflow: visible !important;
        }
        [data-page-wrapper] {
          display: block !important;
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .question-paper-sheet {
          position: relative !important;
          display: block !important;
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          margin: 0 !important;
          padding: ${pageMarginMm}mm !important;
          box-sizing: border-box !important;
          box-shadow: none !important;
          border: none !important;
          border-radius: 0 !important;
          background: #ffffff !important;
          color: #000000 !important;
          overflow: visible !important;
          min-height: 0 !important;
          filter: grayscale(100%) !important;
          overflow-wrap: anywhere !important;
          word-break: break-word !important;
          text-rendering: geometricPrecision !important;
          -webkit-font-smoothing: antialiased !important;
        }
        .question-paper-sheet .flex > *,
        .question-paper-sheet .grid > * {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .question-paper-sheet table {
          width: 100% !important;
          max-width: 100% !important;
          table-layout: fixed !important;
          border-collapse: collapse !important;
        }
        .question-paper-sheet img,
        .question-paper-sheet svg,
        .question-paper-sheet canvas {
          max-width: 100% !important;
          height: auto !important;
        }
        @media print {
          .print-container {
            max-width: 100% !important;
          }
        }
        .question-paper-sheet *:not([data-watermark="true"]):not([data-watermark="true"] *) {
          color: #000000 !important;
          background-color: transparent !important;
          background-image: none !important;
          border-color: #000000 !important;
          box-shadow: none !important;
          text-shadow: none !important;
        }
        .question-paper-sheet .bg-slate-900,
        .question-paper-sheet .bg-slate-950 {
          background-color: #000000 !important;
          color: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .question-paper-sheet .bg-slate-900 *,
        .question-paper-sheet .bg-slate-950 * {
          color: #ffffff !important;
        }
        .question-paper-sheet .bg-white {
          background-color: #ffffff !important;
        }
        .question-paper-sheet img {
          filter: grayscale(100%) contrast(1.18) !important;
        }
        .question-paper-sheet [data-watermark="true"] {
          opacity: 0.06 !important;
          filter: grayscale(100%) !important;
        }
        .question-paper-sheet .katex,
        .question-paper-sheet .katex * {
          color: #000000 !important;
        }
        .question-paper-sheet[data-page-break="true"] {
          break-after: page !important;
          page-break-after: always !important;
        }
        .question-paper-sheet[data-last-page="true"] {
          break-after: avoid !important;
          page-break-after: avoid !important;
        }
        .break-inside-avoid, .print-avoid-break {
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }
        .print\\:hidden, .no-print, button {
          display: none !important;
        }
        @media print {
          html, body {
            width: 100% !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
          .print-container {
            max-width: 100% !important;
          }
        }
      </style>
    `;

    const docHtml = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  ${headNodes.join("\n")}
  ${printStyle}
</head>
<body>
  ${clone.outerHTML}
</body>
</html>`;

    let finished = false;
    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      onAfterPrint?.();
    };

    const triggerPrint = () => {
      if (finished) return;
      finished = true;
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          resolve(false);
          return;
        }
        win.addEventListener("afterprint", () => {
          window.setTimeout(cleanup, 300);
        });
        win.focus();
        win.print();
        // Fallback cleanup in case browser doesn't fire afterprint inside iframe
        window.setTimeout(cleanup, 60000);
        resolve(true);
      } catch {
        cleanup();
        resolve(false);
      }
    };

    iframe.onload = () => {
      const win = iframe.contentWindow;
      const doc = win?.document;
      if (!doc) {
        triggerPrint();
        return;
      }
      // Wait for fonts & images (logo) briefly before opening print dialog
      const imgs = Array.from(doc.images);
      const imgPromises = imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.addEventListener("load", () => res(), { once: true });
              img.addEventListener("error", () => res(), { once: true });
            })
      );
      const fontReady = doc.fonts?.ready ? doc.fonts.ready.catch(() => undefined) : Promise.resolve();
      const timeout = new Promise<void>((res) => window.setTimeout(res, 1200));

      Promise.race([Promise.all([fontReady, ...imgPromises]).then(() => undefined), timeout]).then(() => {
        window.requestAnimationFrame(() => {
          triggerPrint();
        });
      });
    };

    document.body.appendChild(iframe);
    const frameDoc = iframe.contentWindow?.document;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(docHtml);
      frameDoc.close();
    } else {
      cleanup();
      resolve(false);
    }
  });
}
