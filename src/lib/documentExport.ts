import { Document, HeadingLevel, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import { jsPDF } from 'jspdf';
import { DeepScanReport, StylometryReport } from '../types';

function slugify(title: string): string {
  const clean = (title || 'cadence-document')
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || 'cadence-document';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isLikelyHeading(paragraph: string): boolean {
  const trimmed = paragraph.trim();
  if (!trimmed || trimmed.length > 90) return false;
  if (/[.!?]$/.test(trimmed)) return false;
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  if (/^(?:\d+\.?\s+[A-Z]|Chapter|Section|Introduction|Conclusion|Abstract|Summary|References)\b/i.test(trimmed)) {
    return true;
  }
  return trimmed.split(/\s+/).length <= 8 && !/[,;:]/.test(trimmed);
}

export function exportAsTxt(title: string, text: string) {
  const blob = new Blob([text.trim() + '\n'], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${slugify(title)}-revised.txt`);
}

export function exportAsMarkdown(title: string, text: string) {
  const content = `# ${title || 'Revised Document'}\n\n${text.trim()}\n`;
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, `${slugify(title)}-revised.md`);
}

export async function exportAsDocx(title: string, text: string): Promise<void> {
  const paragraphs = text
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const children: Paragraph[] = [];

  if (title && title.trim()) {
    children.push(
      new Paragraph({
        text: title.trim(),
        heading: HeadingLevel.TITLE,
        spacing: { after: 280 },
      })
    );
  }

  for (const raw of paragraphs) {
    const cleanHeading = raw.replace(/^#{1,4}\s+/, '').trim();
    if (isLikelyHeading(raw)) {
      children.push(
        new Paragraph({
          text: cleanHeading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: raw.replace(/\s+/g, ' ').trim(),
              font: 'Georgia',
              size: 23, // 11.5pt
            }),
          ],
          alignment: AlignmentType.LEFT,
          spacing: { after: 180, line: 336 }, // ~1.4x line spacing
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Cadence',
    title: title || 'Revised Document',
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${slugify(title)}-revised.docx`);
}

export function exportAsPdf(title: string, text: string): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 64;
  const marginTop = 68;
  const marginBottom = 64;
  const maxWidth = pageW - marginX * 2;
  let y = marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  if (title && title.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(17, 24, 39);
    const titleLines = doc.splitTextToSize(title.trim(), maxWidth) as string[];
    titleLines.forEach((line) => {
      ensureSpace(26);
      doc.text(line, marginX, y);
      y += 24;
    });
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 4, pageW - marginX, y + 4);
    y += 24;
  }

  const paragraphs = text
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const raw of paragraphs) {
    if (isLikelyHeading(raw)) {
      const heading = raw.replace(/^#{1,4}\s+/, '').trim();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(17, 24, 39);
      const lines = doc.splitTextToSize(heading, maxWidth) as string[];
      ensureSpace(lines.length * 18 + 14);
      y += 8;
      lines.forEach((line) => {
        doc.text(line, marginX, y);
        y += 18;
      });
      y += 4;
    } else {
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.setTextColor(31, 41, 55);
      const lines = doc.splitTextToSize(raw.replace(/\s+/g, ' ').trim(), maxWidth) as string[];
      const lineHeight = 17;
      for (const line of lines) {
        ensureSpace(lineHeight);
        doc.text(line, marginX, y);
        y += lineHeight;
      }
      y += 10;
    }
  }

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.text(`${p} / ${totalPages}`, pageW / 2, pageH - 32, { align: 'center' });
  }

  doc.save(`${slugify(title)}-revised.pdf`);
}

export function exportDetectorReportPdf(
  title: string,
  localReport: StylometryReport,
  deepScan: DeepScanReport | null
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 56;
  const maxWidth = pageW - marginX * 2;
  let y = 60;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 56) {
      doc.addPage();
      y = 56;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(17, 24, 39);
  doc.text('Cadence — Stylometric Diagnostic Report', marginX, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated ${new Date().toLocaleDateString()} · ${localReport.wordCount} words · ${localReport.sentenceCount} sentences`,
    marginX,
    y
  );
  y += 20;

  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, pageW - marginX, y);
  y += 24;

  const score = deepScan ? deepScan.humanLikeness : localReport.humanLikeness;
  const verdict = deepScan ? deepScan.verdict : localReport.verdict;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(29, 78, 216);
  doc.text(`Overall Estimate: ${score}% Human-Like (${verdict})`, marginX, y);
  y += 18;

  if (deepScan?.executiveSummary) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(55, 65, 81);
    const sumLines = doc.splitTextToSize(deepScan.executiveSummary, maxWidth) as string[];
    sumLines.forEach((line) => {
      ensureSpace(15);
      doc.text(line, marginX, y);
      y += 15;
    });
    y += 10;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 24, 39);
  doc.text('Sensitivity Profiles (Heuristic)', marginX, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  localReport.profiles.forEach((p) => {
    ensureSpace(16);
    doc.setTextColor(31, 41, 55);
    doc.text(`${p.name}: ${p.humanLikeness}% human-like (${p.aiRisk}% AI-pattern) — ${p.verdict}`, marginX, y);
    y += 15;
  });

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 24, 39);
  doc.text('Key Stylometric Signals', marginX, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  localReport.signals.forEach((sig) => {
    ensureSpace(26);
    doc.setTextColor(31, 41, 55);
    doc.text(`${sig.label} (${sig.rawValue}) — ${sig.detail}`, marginX, y);
    y += 15;
  });

  if (localReport.cliches.length > 0) {
    y += 10;
    ensureSpace(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text(`Flagged Stock Phrases (${localReport.formulaicPhraseCount})`, marginX, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    localReport.cliches.slice(0, 15).forEach((c) => {
      ensureSpace(14);
      doc.text(`"${c.phrase}" (${c.count}x) — Try: ${c.suggestion}`, marginX, y);
      y += 14;
    });
  }

  y += 16;
  ensureSpace(26);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const note = doc.splitTextToSize(
    'Note: Heuristic linguistic estimates modeled on published detection signals. Not affiliated with Turnitin, Originality.ai, or GPTZero.',
    maxWidth
  ) as string[];
  note.forEach((l) => {
    doc.text(l, marginX, y);
    y += 12;
  });

  doc.save(`${slugify(title)}-diagnostic-report.pdf`);
}
