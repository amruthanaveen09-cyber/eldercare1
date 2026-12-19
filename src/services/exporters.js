import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

/** Downloads rows as a CSV file that opens in Excel. columns: [{key, label}] or [{value: fn, label}] */
export function exportCSV(filename, columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => esc(c.label)).join(',')];
  rows.forEach((r) => lines.push(columns.map((c) => esc(c.value ? c.value(r) : r[c.key])).join(',')));
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  download(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

/** Creates a PDF with a title, a few summary lines and a table. */
export function exportPDF(filename, title, subtitleLines, columns, rows) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(16);
  doc.setTextColor(27, 42, 74);
  doc.text(title, 14, 16);
  doc.setFontSize(9);
  doc.setTextColor(90);
  const lines = [...subtitleLines, `Generated ${new Date().toLocaleString()} – ElderCare (college demonstration system)`];
  lines.forEach((l, i) => doc.text(l, 14, 23 + i * 5));
  autoTable(doc, {
    startY: 26 + lines.length * 5,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => {
      const v = c.value ? c.value(r) : r[c.key];
      return v === null || v === undefined ? '' : String(v);
    })),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [27, 42, 74] },
    alternateRowStyles: { fillColor: [243, 245, 248] },
  });
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
