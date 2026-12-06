import { rupeesPlain } from "../domain/format";
import type { ReportTable } from "../domain/ledger";

type Cell = string | number;

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Spreadsheet-safe CSV: quoted, and cells starting with = + - @ are prefixed so Excel won't run them as formulas. */
export function toCsv(rows: Cell[][]): string {
  const esc = (c: Cell) => {
    let s = String(c ?? "");
    if (typeof c === "string" && /^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

export function downloadCsv(name: string, rows: Cell[][]) {
  // BOM so Excel opens ₹ and Telugu names correctly.
  save(new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" }), name.endsWith(".csv") ? name : `${name}.csv`);
}

export function tableCsv(name: string, t: ReportTable) {
  downloadCsv(name, [t.head, ...t.rows, ...(t.total ? [t.total] : [])]);
}

/** A landscape A4 report: title, period line, the table and its total row. */
export async function tablePdf(name: string, business: string, t: ReportTable, period: string) {
  const [{ jsPDF }, at] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
  // The built-in PDF font has no ₹, minus sign or Indic glyphs: use "Rs." and "-" instead.
  const clean = (s: string) => s.replace(/₹/g, "Rs.").replace(/−/g, "-").replace(/[–—]/g, "-").replace(/·/g, "|");
  const W = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(30);
  doc.text(clean(t.title), 40, 46);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(100);
  doc.text(clean(`${business}  |  ${period}  |  generated ${new Date().toLocaleString("en-IN")}`), 40, 62);
  const fmt = (c: Cell, i: number) => clean(t.money.includes(i) && typeof c === "number" ? rupeesPlain(c) : String(c ?? ""));
  at.default(doc, {
    startY: 78,
    head: [t.head],
    body: t.rows.map((r) => r.map(fmt)),
    foot: t.total ? [t.total.map(fmt)] : undefined,
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 4, textColor: 30 },
    headStyles: { fillColor: [24, 24, 27], textColor: 255 },
    footStyles: { fillColor: [235, 235, 238], textColor: 20, fontStyle: "bold" },
    columnStyles: Object.fromEntries(t.money.map((i) => [i, { halign: "right" }])),
    margin: { left: 40, right: 40 },
  });
  if (t.note) {
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
    doc.setFontSize(8).setTextColor(110).text(doc.splitTextToSize(clean(t.note), W - 80), 40, y);
  }
  doc.save(name.endsWith(".pdf") ? name : `${name}.pdf`);
}
