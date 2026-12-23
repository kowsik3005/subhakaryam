import type { jsPDF } from "jspdf";
import { venueName } from "../data/selectors";
import { fmtDate, rupeesPlain as prs, today } from "../domain/format";
import { bookingTotal, lineTotal } from "../domain/money";
import { byFunction, estimateRange } from "../domain/quote";
import { levelLabel } from "../domain/catalogue";
import type { Booking, DB, Payment } from "../domain/types";

type AutoTableDoc = jsPDF & { autoTable: (o: Record<string, unknown>) => void; lastAutoTable: { finalY: number } };

/** jsPDF is ~300 KB, so it loads only when someone first makes a PDF. */
async function loadPdf() {
  const [{ jsPDF }, at] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  return { jsPDF, autoTable: at.default };
}

const RED: [number, number, number] = [179, 18, 46];
const TABLE = {
  theme: "grid",
  styles: { fontSize: 9, cellPadding: 5, lineColor: [225, 215, 208], textColor: 30 },
  headStyles: { fillColor: [251, 233, 236], textColor: [120, 20, 35], fontStyle: "bold" },
  margin: { left: 40, right: 40 },
};

async function base(db: DB, title: string, no: string) {
  const { jsPDF, autoTable } = await loadPdf();
  const doc = new jsPDF({ unit: "pt", format: "a4" }) as AutoTableDoc;
  doc.autoTable = (o) => autoTable(doc, o as never);
  const s = db.settings;
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(...RED);
  doc.rect(0, 0, W, 8, "F");
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...RED);
  doc.text(s.name || "", 40, 44);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90);
  doc.text([s.address || "", [s.phone, s.email].filter(Boolean).join("  |  ")], 40, 60);
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(30);
  doc.text(title, W - 40, 44, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90);
  doc.text([`No. ${no}`, `Date: ${fmtDate(today())}`], W - 40, 58, { align: "right" });
  doc.setDrawColor(220).line(40, 82, W - 40, 82);
  return { doc, W, y: 100 };
}

function heading(doc: jsPDF, t: string, y: number) {
  doc.setFont("helvetica", "bold").setFontSize(10.5).setTextColor(...RED);
  doc.text(t, 40, y);
  doc.setTextColor(30).setFont("helvetica", "normal").setFontSize(9.5);
  return y + 14;
}

function para(doc: jsPDF, t: string, y: number, W: number) {
  for (const l of doc.splitTextToSize(t, W - 80) as string[]) {
    if (y > 790) {
      doc.addPage();
      y = 50;
    }
    doc.text(l, 40, y);
    y += 12.5;
  }
  return y + 4;
}

/** The approximate estimate for a client. No costs, margins or vendor names. */
export async function quotePdf(db: DB, b: Booking) {
  const T = bookingTotal(b);
  const [lo, hi] = estimateRange(T);
  const { doc, W } = await base(db, "Approximate Estimate", b.code);
  let y = heading(doc, "Prepared for", 100);
  y = para(doc, [b.customer.name, b.customer.phone].filter(Boolean).join("  |  "), y, W);
  y = para(doc, [b.type, b.date ? fmtDate(b.date) : "Date to be fixed", b.guests ? `about ${b.guests} guests` : "", venueName(db, b)].filter(Boolean).join("  |  "), y - 4, W);
  const body: unknown[] = [];
  const groups = byFunction(b);
  for (const g of groups) {
    const f = b.functions.find((x) => x.name === g.name);
    const when = f ? [f.date ? fmtDate(f.date) : "", f.time, f.guests ? `${f.guests} guests` : ""].filter(Boolean).join(", ") : "";
    if (groups.length > 1) body.push([{ content: `${g.whole ? "For the whole event" : g.name}${when ? `  (${when})` : ""}`, colSpan: 3, styles: { fontStyle: "bold", fillColor: [250, 246, 242] } }, { content: prs(g.total), styles: { fontStyle: "bold", fillColor: [250, 246, 242] } }]);
    for (const i of g.items) body.push([i.name + (i.desc ? `\n${i.desc}` : ""), levelLabel(i.level) || "-", String(i.qty), lineTotal(i) ? prs(lineTotal(i)) : "Included"]);
  }
  if (b.discount) body.push([{ content: "Discount", colSpan: 3 }, `- ${prs(b.discount)}`]);
  body.push([{ content: "Approximate total", colSpan: 3, styles: { fontStyle: "bold" } }, { content: prs(T), styles: { fontStyle: "bold" } }]);
  doc.autoTable({ ...TABLE, startY: y + 4, head: [["Service", "Level", "Qty", "About"]], body, columnStyles: { 1: { cellWidth: 65 }, 2: { halign: "right", cellWidth: 45 }, 3: { halign: "right", cellWidth: 95 } } });
  y = doc.lastAutoTable.finalY + 20;
  if (y > 720) (doc.addPage(), (y = 50));
  y = heading(doc, "Please note", y);
  para(doc, `These are approximate amounts for the choices above. The final total may come between ${prs(lo)} and ${prs(hi)}.\nThe exact amount is confirmed in a written agreement before you pay any advance.\nYour date, halls and vendors are confirmed only with that agreement.`, y, W);
  doc.save(`Estimate-${b.code}.pdf`);
}

export async function agreementPdf(db: DB, b: Booking) {
  const s = db.settings;
  const T = bookingTotal(b);
  const c = b.customer || { name: "", phone: "" };
  const v = b.agreement?.version || 1;
  const { doc, W } = await base(db, "Event Service Agreement", b.code + (v > 1 ? ` rev ${v}` : ""));
  let y = heading(doc, "Customer", 100);
  y = para(doc, [c.name, c.phone, c.address].filter(Boolean).join("  |  "), y, W);
  y = heading(doc, "Event", y + 4);
  y = para(doc, `${b.type} on ${fmtDate(b.date)}  |  ${b.guests || "-"} guests  |  Venue: ${venueName(db, b) || "To be confirmed"}`, y, W);
  if (b.functions.length) {
    const place = (name: string) => [...new Set(b.items.filter((i) => i.fn === name && i.cat === "Hall" && i.hallId).map((i) => db.halls[i.hallId!]?.name))].join(", ") || b.venue || "-";
    doc.autoTable({ ...TABLE, startY: y, head: [["Function", "Date", "Time", "Guests", "Place"]], body: b.functions.map((f) => [f.name, fmtDate(f.date || b.date), f.time || "-", String(f.guests || b.guests || "-"), place(f.name)]) });
    y = doc.lastAutoTable.finalY + 16;
  }
  y = heading(doc, "Services included", y + 4);
  // Services grouped by function in programme order, each with its own subtotal.
  const order = [...b.functions.map((f) => f.name), "Whole event"];
  const fns = order.filter((g) => b.items.some((i) => (i.fn || "Whole event") === g));
  const body: unknown[] = [];
  for (const g of fns) {
    const rows = b.items.filter((i) => (i.fn || "Whole event") === g);
    if (fns.length > 1) body.push([{ content: g === "Whole event" ? "For the whole event" : g, colSpan: 4, styles: { fontStyle: "bold", fillColor: [250, 246, 242] } }]);
    rows.forEach((i) => body.push([i.name + (i.desc ? `\n${i.desc}` : ""), String(i.qty), prs(i.rate), prs(lineTotal(i))]));
    if (fns.length > 1) body.push([{ content: `${g === "Whole event" ? "Whole event" : g} subtotal`, colSpan: 3, styles: { halign: "right", textColor: [110, 90, 82] } }, { content: prs(rows.reduce((t, i) => t + lineTotal(i), 0)), styles: { textColor: [110, 90, 82] } }]);
  }
  if (b.discount) body.push([{ content: "Discount", colSpan: 3 }, `- ${prs(b.discount)}`]);
  body.push([{ content: "Total", colSpan: 3, styles: { fontStyle: "bold" } }, { content: prs(T), styles: { fontStyle: "bold" } }]);
  doc.autoTable({ ...TABLE, startY: y, head: [["Service", "Qty", "Rate", "Amount"]], body, columnStyles: { 1: { halign: "right", cellWidth: 45 }, 2: { halign: "right", cellWidth: 80 }, 3: { halign: "right", cellWidth: 90 } } });
  y = doc.lastAutoTable.finalY + 18;
  y = heading(doc, "Payment plan", y);
  doc.autoTable({ ...TABLE, startY: y, head: [["Instalment", "Due date", "Amount"]], body: b.schedule.map((r) => [r.label, r.due ? fmtDate(r.due) : "-", prs(r.amount)]), columnStyles: { 2: { halign: "right", cellWidth: 100 } } });
  y = doc.lastAutoTable.finalY + 18;
  if (y > 700) (doc.addPage(), (y = 50));
  y = heading(doc, "Terms", y);
  y = para(doc, (s.terms || "") + (b.extraTerms ? `\n${b.extraTerms}` : ""), y, W);
  if (y > 740) (doc.addPage(), (y = 50));
  y = heading(doc, "Cancellation policy", y + 4);
  y = para(doc, s.cancel || "", y, W);
  if (y > 730) (doc.addPage(), (y = 60));
  y += 36;
  doc.setDrawColor(150).line(40, y, 250, y).line(W - 250, y, W - 40, y);
  doc.setFontSize(9).setTextColor(90);
  doc.text(`For ${s.name}`, 40, y + 13);
  doc.text(`Customer: ${c.name || ""}`, W - 250, y + 13);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i).setFontSize(8).setTextColor(140);
    doc.text(`${b.code}  |  Page ${i} of ${pages}`, W / 2, 820, { align: "center" });
  }
  doc.save(`Agreement-${b.code}.pdf`);
}

export async function receiptPdf(db: DB, p: Payment) {
  const b = db.bookings[p.bookingId];
  const T = b ? bookingTotal(b) : 0;
  const upTo = Object.values(db.payments)
    .filter((x) => x.bookingId === p.bookingId && (x.date || "") <= (p.date || "") && (x.date !== p.date || x.receiptNo <= p.receiptNo))
    .reduce((s, x) => s + (x.kind === "refund" ? -x.amount : x.amount), 0);
  const { doc, W } = await base(db, "Payment Receipt", p.receiptNo);
  doc.autoTable({
    ...TABLE,
    startY: 100,
    body: [
      ["Received from", b?.customer?.name || ""],
      ["Booking", `${b?.code || ""}  |  ${b?.type || ""} on ${fmtDate(b?.date)}`],
      ["Amount received", { content: prs(p.amount), styles: { fontStyle: "bold", fontSize: 12 } }],
      ["Date", fmtDate(p.date)],
      ["Mode", p.mode + (p.ref ? `  |  Ref ${p.ref}` : "")],
      ["Towards", p.note || "Event services"],
      ["Total agreed", prs(T)],
      ["Paid to date", prs(upTo)],
      ["Balance", { content: prs(Math.max(0, T - upTo)), styles: { fontStyle: "bold" } }],
    ],
    columnStyles: { 0: { cellWidth: 140, textColor: [110, 90, 82] } },
  });
  const y = doc.lastAutoTable.finalY + 50;
  doc.setDrawColor(150).line(W - 240, y, W - 40, y);
  doc.setFontSize(9).setTextColor(90).text(`Received by: ${p.by || db.settings.name}`, W - 240, y + 13);
  doc.save(`Receipt-${p.receiptNo}.pdf`);
}

export async function dayPlanPdf(db: DB, b: Booking) {
  const { doc, W } = await base(db, "Day Plan", b.code);
  let y = heading(doc, `${b.type} | ${b.customer?.name || ""}`, 100);
  y = para(doc, `${fmtDate(b.date)}  |  ${b.guests || "-"} guests  |  ${venueName(db, b)}`, y, W);
  doc.autoTable({ ...TABLE, startY: y, head: [["Time", "What happens", "Who"]], body: b.runsheet.map((r) => [r.time, r.what, r.who || ""]), columnStyles: { 0: { cellWidth: 50 } } });
  y = heading(doc, "Contacts", doc.lastAutoTable.finalY + 18);
  const rows: string[][] = [];
  for (const hid of new Set(b.items.filter((i) => i.cat === "Hall" && i.hallId).map((i) => i.hallId!))) {
    const h = db.halls[hid];
    if (h) rows.push([h.name, `Hall · ${b.items.filter((i) => i.hallId === hid).map((i) => i.fn).join(", ")}`, `${h.contact || ""} ${h.phone || ""}`]);
  }
  for (const id of new Set(b.items.map((i) => i.vendorId).filter((v) => v && v !== "self"))) {
    const v = db.vendors[id];
    if (v) rows.push([v.name, b.items.filter((i) => i.vendorId === id).map((i) => i.name).join(", "), v.phone || ""]);
  }
  rows.push([b.customer?.name || "", "Customer", b.customer?.phone || ""]);
  doc.autoTable({ ...TABLE, startY: y, head: [["Name", "Role", "Phone"]], body: rows });
  doc.save(`Day-plan-${b.code}.pdf`);
}
