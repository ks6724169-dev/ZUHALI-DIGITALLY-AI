import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle
} from 'docx';
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

export const CODE_LANG_TO_EXT = {
  html: 'html',
  htm: 'html',
  markup: 'html',
  css: 'css',
  scss: 'scss',
  js: 'js',
  javascript: 'js',
  jsx: 'jsx',
  ts: 'ts',
  typescript: 'ts',
  tsx: 'tsx',
  py: 'py',
  python: 'py',
  json: 'json',
  md: 'md',
  markdown: 'md',
  csv: 'csv',
  sql: 'sql',
  sh: 'sh',
  bash: 'sh',
  shell: 'sh',
  zsh: 'sh',
  xml: 'xml',
  yaml: 'yml',
  yml: 'yml',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  php: 'php',
  rb: 'rb',
  ruby: 'rb',
  go: 'go',
  rs: 'rs',
  rust: 'rs',
  svg: 'svg',
  mermaid: 'mmd',
  mmd: 'mmd',
  env: 'env',
  ini: 'ini',
  toml: 'toml',
  rtf: 'rtf',
  txt: 'txt',
  text: 'txt'
};

export function getExtensionFromFilename(filename = '') {
  const clean = String(filename || '').trim();
  const match = clean.match(/\.([a-zA-Z0-9]{1,10})$/);
  return match ? match[1].toLowerCase() : 'txt';
}

export function getMimeTypeForExt(ext = 'txt') {
  const e = ext.toLowerCase().replace(/^\./, '');
  const map = {
    pdf: 'application/pdf',
    zip: 'application/zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    doc: 'application/msword',
    rtf: 'application/rtf',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    csv: 'text/csv;charset=utf-8',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ppt: 'application/vnd.ms-powerpoint',
    txt: 'text/plain;charset=utf-8',
    md: 'text/markdown;charset=utf-8',
    json: 'application/json;charset=utf-8',
    html: 'text/html;charset=utf-8',
    htm: 'text/html;charset=utf-8',
    css: 'text/css;charset=utf-8',
    js: 'application/javascript;charset=utf-8',
    jsx: 'text/jsx;charset=utf-8',
    ts: 'text/typescript;charset=utf-8',
    tsx: 'text/tsx;charset=utf-8',
    py: 'text/x-python;charset=utf-8',
    java: 'text/x-java-source;charset=utf-8',
    c: 'text/x-c;charset=utf-8',
    cpp: 'text/x-c++src;charset=utf-8',
    h: 'text/x-c;charset=utf-8',
    php: 'application/x-httpd-php;charset=utf-8',
    sql: 'application/sql;charset=utf-8',
    sh: 'application/x-sh;charset=utf-8',
    xml: 'application/xml;charset=utf-8',
    yaml: 'text/yaml;charset=utf-8',
    yml: 'text/yaml;charset=utf-8',
    svg: 'image/svg+xml;charset=utf-8',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    ico: 'image/x-icon',
    mmd: 'text/plain;charset=utf-8',
    env: 'text/plain;charset=utf-8',
    ini: 'text/plain;charset=utf-8',
    toml: 'text/plain;charset=utf-8',
    log: 'text/plain;charset=utf-8'
  };
  return map[e] || 'text/plain;charset=utf-8';
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'download.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function parseJsonSafe(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

export function stripOptionalCodeFence(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/^`{3,5}[a-zA-Z0-9_+#-]*\r?\n/, '')
    .replace(/\r?\n`{3,5}$/, '')
    .trim();
}

function parseInlineMarkdownRuns(line) {
  const parts = String(line || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts
    .filter((p) => p.length > 0)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return new TextRun({ text: part.slice(2, -2), bold: true });
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return new TextRun({ text: part.slice(1, -1), font: 'Consolas' });
      }
      return new TextRun({ text: part });
    });
}

function parseMarkdownTableRows(lines, startIdx) {
  const tableRows = [];
  let idx = startIdx;
  while (idx < lines.length && lines[idx].trim().includes('|')) {
    const trimmed = lines[idx].trim();
    if (/^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed)) {
      idx++;
      continue;
    }
    const cells = trimmed
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());
    if (cells.length > 0) {
      tableRows.push(cells);
    }
    idx++;
  }
  return { tableRows, nextIdx: idx };
}

export function parseTabularData(rawContent) {
  const cleaned = stripOptionalCodeFence(rawContent);
  const json = parseJsonSafe(cleaned);

  if (json) {
    if (Array.isArray(json)) {
      return [{ name: 'Sheet1', rows: json }];
    }
    if (Array.isArray(json.sheets) && json.sheets.length > 0) {
      return json.sheets.map((s, idx) => ({
        name: String(s.name || `Sheet${idx + 1}`).slice(0, 31),
        rows: Array.isArray(s.rows) ? s.rows : []
      }));
    }
    if (Array.isArray(json.rows)) {
      return [{ name: String(json.name || 'Sheet1').slice(0, 31), rows: json.rows }];
    }
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const pipeLines = lines.filter((l) => l.includes('|'));
  if (pipeLines.length >= 2) {
    const rows = [];
    for (const line of pipeLines) {
      const trimmed = line.trim();
      if (/^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed)) continue;
      rows.push(
        trimmed
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
      );
    }
    if (rows.length > 0) {
      return [{ name: 'Sheet1', rows }];
    }
  }

  // Parse CSV / TSV lines
  const rows = lines.map((line) => {
    const delimiter = line.includes('\t') && !line.includes(',') ? '\t' : ',';
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });

  return [{ name: 'Sheet1', rows }];
}

// =====================================================================
// 1. PDF Generator (crisp vector jsPDF + Devanagari/Unicode canvas pagination)
// =====================================================================
async function generatePdfBlob(content, filename) {
  const cleaned = stripOptionalCodeFence(content);
  const hasNonLatin = /[^\x00-\xFF]/.test(cleaned);

  if (!hasNonLatin) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 48;
    const maxLineWidth = pageWidth - margin * 2;
    let y = margin + 8;

    const ensureSpace = (needed = 20) => {
      if (y + needed > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    const lines = cleaned.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        y += 8;
        continue;
      }

      if (trimmed.startsWith('# ')) {
        ensureSpace(32);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        const wrapped = doc.splitTextToSize(trimmed.slice(2).trim(), maxLineWidth);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 22 + 8;
      } else if (trimmed.startsWith('## ')) {
        ensureSpace(26);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        const wrapped = doc.splitTextToSize(trimmed.slice(3).trim(), maxLineWidth);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 18 + 6;
      } else if (trimmed.startsWith('### ')) {
        ensureSpace(22);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        const wrapped = doc.splitTextToSize(trimmed.slice(4).trim(), maxLineWidth);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 16 + 4;
      } else if (/^[-*•]\s+/.test(trimmed)) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(11);
        const text = '• ' + trimmed.replace(/^[-*•]\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1');
        const wrapped = doc.splitTextToSize(text, maxLineWidth - 12);
        ensureSpace(wrapped.length * 15 + 4);
        doc.text(wrapped, margin + 10, y);
        y += wrapped.length * 15 + 3;
      } else if (trimmed.includes('|') && i + 1 < lines.length && lines[i + 1].trim().includes('|')) {
        const { tableRows, nextIdx } = parseMarkdownTableRows(lines, i);
        i = nextIdx - 1;
        for (let r = 0; r < tableRows.length; r++) {
          const rowText = tableRows[r].join('   |   ');
          doc.setFont('helvetica', r === 0 ? 'bold' : 'normal');
          doc.setFontSize(10);
          const wrapped = doc.splitTextToSize(rowText, maxLineWidth);
          ensureSpace(wrapped.length * 14 + 6);
          doc.text(wrapped, margin, y);
          y += wrapped.length * 14 + 4;
        }
        y += 6;
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(11);
        const plain = trimmed.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
        const wrapped = doc.splitTextToSize(plain, maxLineWidth);
        ensureSpace(wrapped.length * 15 + 4);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 15 + 4;
      }
    }

    return doc.output('blob');
  }

  // Unicode / Hindi / Devanagari & rich formatted A4 PDF path via html2canvas (no SVG foreignObject taint issues on Android Chrome)
  const htmlBody = DOMPurify.sanitize(marked.parse(cleaned, { gfm: true, breaks: true }));
  const container = document.createElement('div');
  container.style.cssText =
    'position:fixed;left:-99999px;top:0;width:794px;background:#ffffff;color:#111827;padding:48px 56px;box-sizing:border-box;font-family:"Noto Sans Devanagari","Inter","Segoe UI",system-ui,sans-serif;font-size:14.5px;line-height:1.65;';
  container.innerHTML = `<style>
    h1{font-size:22px;font-weight:700;margin:0 0 12px;color:#0f172a;border-bottom:2px solid #e2e8f0;padding-bottom:6px;}
    h2{font-size:17px;font-weight:700;margin:18px 0 8px;color:#1e293b;}
    h3{font-size:15px;font-weight:700;margin:14px 0 6px;color:#334155;}
    p{margin:0 0 10px;color:#1f2937;}
    ul,ol{margin:0 0 12px;padding-left:22px;color:#1f2937;}
    li{margin-bottom:5px;}
    strong{color:#0f172a;font-weight:700;}
    table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;}
    th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;color:#1e293b;}
    th{background:#f1f5f9;font-weight:700;color:#0f172a;}
    tr:nth-child(even) td{background:#f8fafc;}
    code,pre{background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;font-family:monospace;font-size:12.5px;color:#0f172a;}
    pre{padding:10px;white-space:pre-wrap;}
  </style>${htmlBody}`;
  document.body.appendChild(container);

  try {
    const html2canvasMod = await import('html2canvas');
    const html2canvas = html2canvasMod.default || html2canvasMod;
    const renderedCanvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: 794
    });

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const a4W = doc.internal.pageSize.getWidth();
    const a4H = doc.internal.pageSize.getHeight();
    const pageHeightPx = Math.round((renderedCanvas.width * a4H) / a4W);
    const totalPages = Math.max(1, Math.ceil(renderedCanvas.height / pageHeightPx));

    for (let p = 0; p < totalPages; p++) {
      if (p > 0) doc.addPage();
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = renderedCanvas.width;
      sliceCanvas.height = pageHeightPx;
      const sCtx = sliceCanvas.getContext('2d');
      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);

      const srcY = p * pageHeightPx;
      const srcH = Math.min(pageHeightPx, renderedCanvas.height - srcY);
      if (srcH > 0) {
        sCtx.drawImage(
          renderedCanvas,
          0,
          srcY,
          renderedCanvas.width,
          srcH,
          0,
          0,
          renderedCanvas.width,
          srcH
        );
      }

      const pageDataUrl = sliceCanvas.toDataURL('image/jpeg', 0.94);
      doc.addImage(pageDataUrl, 'JPEG', 0, 0, a4W, a4H);
    }

    return doc.output('blob');
  } catch {
    // Safe fallback if html2canvas fails
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFontSize(12);
    const lines = doc.splitTextToSize(cleaned, 500);
    doc.text(lines, 45, 50);
    return doc.output('blob');
  } finally {
    document.body.removeChild(container);
  }
}

// =====================================================================
// 2. DOCX / DOC / RTF Generators
// =====================================================================
async function generateDocxBlob(content) {
  const cleaned = stripOptionalCodeFence(content);
  const lines = cleaned.split(/\r?\n/);
  const children = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      children.push(new Paragraph({ text: '' }));
      continue;
    }

    if (trimmed.startsWith('# ')) {
      children.push(
        new Paragraph({
          text: trimmed.slice(2).trim(),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 }
        })
      );
    } else if (trimmed.startsWith('## ')) {
      children.push(
        new Paragraph({
          text: trimmed.slice(3).trim(),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 }
        })
      );
    } else if (trimmed.startsWith('### ')) {
      children.push(
        new Paragraph({
          text: trimmed.slice(4).trim(),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 80 }
        })
      );
    } else if (/^[-*•]\s+/.test(trimmed)) {
      children.push(
        new Paragraph({
          children: parseInlineMarkdownRuns(trimmed.replace(/^[-*•]\s+/, '')),
          bullet: { level: 0 },
          spacing: { after: 60 }
        })
      );
    } else if (trimmed.includes('|') && i + 1 < lines.length && lines[i + 1].trim().includes('|')) {
      const { tableRows, nextIdx } = parseMarkdownTableRows(lines, i);
      i = nextIdx - 1;
      if (tableRows.length > 0) {
        const docRows = tableRows.map(
          (row, rIdx) =>
            new TableRow({
              children: row.map(
                (cell) =>
                  new TableCell({
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                      left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                      right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' }
                    },
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: cell, bold: rIdx === 0 })]
                      })
                    ]
                  })
              )
            })
        );
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: docRows
          })
        );
      }
    } else {
      children.push(
        new Paragraph({
          children: parseInlineMarkdownRuns(trimmed),
          spacing: { after: 100 }
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ children: children.length ? children : [new Paragraph({ text: '' })] }]
  });
  return Packer.toBlob(doc);
}

function generateWordDocBlob(content) {
  const cleaned = stripOptionalCodeFence(content);
  const htmlBody = DOMPurify.sanitize(marked.parse(cleaned, { gfm: true, breaks: true }));
  const wordHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Document</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px 8px}</style>
</head><body>${htmlBody}</body></html>`;
  return new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
}

function generateRtfBlob(content) {
  const cleaned = stripOptionalCodeFence(content);
  const escapeRtf = (str) => {
    let out = '';
    for (const ch of str) {
      const code = ch.codePointAt(0);
      if (ch === '\\' || ch === '{' || ch === '}') {
        out += '\\' + ch;
      } else if (ch === '\n') {
        out += '\\par\n';
      } else if (ch === '\r') {
        continue;
      } else if (code > 127) {
        if (code <= 32767) {
          out += `\\u${code}?`;
        } else {
          out += `\\u${code - 65536}?`;
        }
      } else {
        out += ch;
      }
    }
    return out;
  };
  const rtf = `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}\\fs24\n${escapeRtf(cleaned)}\n}`;
  return new Blob([rtf], { type: 'application/rtf' });
}

// =====================================================================
// 3. XLSX / XLS / ODS / CSV Spreadsheet Generators
// =====================================================================
function generateSpreadsheetBlob(content, ext) {
  const sheets = parseTabularData(content);
  const wb = XLSX.utils.book_new();

  for (const sheet of sheets) {
    let ws;
    if (sheet.rows.length > 0 && typeof sheet.rows[0] === 'object' && !Array.isArray(sheet.rows[0])) {
      ws = XLSX.utils.json_to_sheet(sheet.rows);
    } else {
      ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    }
    XLSX.utils.book_append_sheet(wb, ws, sheet.name || 'Sheet1');
  }

  const normalizedExt = ext.toLowerCase();
  if (normalizedExt === 'csv') {
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const csvStr = XLSX.utils.sheet_to_csv(firstSheet);
    return new Blob(['\ufeff', csvStr], { type: 'text/csv;charset=utf-8' });
  }

  const bookType = normalizedExt === 'ods' ? 'ods' : normalizedExt === 'xls' ? 'biff8' : 'xlsx';
  const out = XLSX.write(wb, { bookType, type: 'array' });
  return new Blob([out], { type: getMimeTypeForExt(normalizedExt) });
}

// =====================================================================
// 4. PPTX / PPT PowerPoint Generator + Parser
// =====================================================================
export function parsePresentationSlides(content, filename = 'Presentation') {
  const cleaned = stripOptionalCodeFence(content);
  const json = parseJsonSafe(cleaned);

  let slides = [];
  if (json && Array.isArray(json.slides)) {
    slides = json.slides;
  } else {
    const rawBlocks = cleaned.split(/\n-{3,}\n/).filter((b) => b.trim());
    const blocks = rawBlocks.length > 1 ? rawBlocks : cleaned.split(/\n(?=#{1,2}\s+)/).filter((b) => b.trim());

    slides = blocks.map((block, idx) => {
      const blockLines = block.trim().split(/\r?\n/);
      let slideTitle = `Slide ${idx + 1}`;
      const bullets = [];
      for (const l of blockLines) {
        const t = l.trim();
        if (!t) continue;
        if (/^#{1,3}\s+/.test(t) && bullets.length === 0 && slideTitle === `Slide ${idx + 1}`) {
          slideTitle = t.replace(/^#{1,3}\s+/, '').trim();
        } else {
          bullets.push(t.replace(/^[-*•]\s+/, '').replace(/^\d+\.\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1'));
        }
      }
      return { title: slideTitle, bullets };
    });
  }

  return {
    title: json?.title || filename.replace(/\.[^.]+$/, ''),
    subtitle: json?.subtitle || '',
    slides: slides.length > 0 ? slides : [{ title: filename, bullets: [cleaned || 'Generated by Zuhali AI'] }]
  };
}

async function generatePptxBlob(content, filename) {
  const deck = parsePresentationSlides(content, filename);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Zuhali AI';
  pptx.title = deck.title;

  if (deck.subtitle) {
    const cover = pptx.addSlide();
    cover.background = { color: '0F172A' };
    cover.addText(String(deck.title), {
      x: 0.8,
      y: 2.2,
      w: 11.7,
      h: 1.4,
      fontSize: 36,
      bold: true,
      color: 'FFFFFF',
      align: 'center'
    });
    cover.addText(String(deck.subtitle), {
      x: 1.2,
      y: 3.7,
      w: 10.9,
      h: 0.8,
      fontSize: 18,
      color: '94A3B8',
      align: 'center'
    });
  }

  deck.slides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.14, fill: { color: '2563EB' } });

    slide.addText(String(s.title || `Slide ${idx + 1}`), {
      x: 0.7,
      y: 0.45,
      w: 11.9,
      h: 0.75,
      fontSize: 26,
      bold: true,
      color: '0F172A'
    });

    const bulletItems = Array.isArray(s.bullets)
      ? s.bullets
      : typeof s.content === 'string'
        ? s.content.split(/\r?\n/).filter(Boolean)
        : [];

    if (bulletItems.length > 0) {
      slide.addText(
        bulletItems.map((b) => ({
          text: String(b),
          options: { bullet: true, breakLine: true }
        })),
        {
          x: 0.8,
          y: 1.45,
          w: 11.7,
          h: 5.3,
          fontSize: 18,
          color: '334155',
          valign: 'top',
          paraSpaceAfter: 10
        }
      );
    }

    if (s.notes) {
      slide.addNotes(String(s.notes));
    }

    slide.addText(`${idx + 1}`, {
      x: 12.1,
      y: 7.0,
      w: 0.7,
      h: 0.3,
      fontSize: 11,
      color: '94A3B8',
      align: 'right'
    });
  });

  const data = await pptx.write({ outputType: 'blob' });
  return data;
}

// =====================================================================
// 5. ZIP Archive Generator + Entry Parser
// =====================================================================
export function parseZipEntries(content, fallbackFilename = 'bundle.txt') {
  const cleaned = stripOptionalCodeFence(content);
  const json = parseJsonSafe(cleaned);
  const files = [];

  if (json && Array.isArray(json.files)) {
    for (const entry of json.files) {
      const path = String(entry?.path || entry?.name || 'file.txt').replace(/^\/+/, '');
      const fileContent = typeof entry?.content === 'string' ? entry.content : JSON.stringify(entry?.content || '', null, 2);
      files.push({ path, content: fileContent });
    }
  } else if (json && typeof json === 'object' && !Array.isArray(json)) {
    const entries = Object.entries(json);
    if (entries.length > 0 && entries.every(([, v]) => typeof v === 'string')) {
      for (const [path, fileContent] of entries) {
        files.push({ path: path.replace(/^\/+/, ''), content: fileContent });
      }
    } else {
      files.push({ path: 'data.json', content: JSON.stringify(json, null, 2) });
    }
  } else {
    const labeledRegex = /(?:^|\n)(?:#{1,4}\s+|\/\/\s*file:\s*|<!--\s*file:\s*)([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})\s*(?:-->)?\s*\n```[a-zA-Z0-9_+#-]*\r?\n([\s\S]*?)```/g;
    let m;
    while ((m = labeledRegex.exec(cleaned)) !== null) {
      files.push({ path: m[1].replace(/^\/+/, ''), content: m[2] });
    }
    if (files.length === 0) {
      files.push({ path: fallbackFilename.replace(/\.zip$/i, '.txt') || 'README.txt', content: cleaned });
    }
  }
  return files;
}

export async function generateZipBlob(content, fallbackFilename = 'bundle.txt') {
  const zip = new JSZip();
  const entries = parseZipEntries(content, fallbackFilename);
  for (const entry of entries) {
    zip.file(entry.path, entry.content);
  }
  return zip.generateAsync({ type: 'blob' });
}

// =====================================================================
// 6. Image Rasterizer (SVG -> PNG / JPG / WEBP / ICO)
// =====================================================================
async function svgToRasterBlob(svgRaw, targetExt) {
  let svg = stripOptionalCodeFence(svgRaw);
  if (!svg.includes('<svg')) {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" fill="#0f172a"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="28">${svg.replace(/[<>&]/g, '')}</text></svg>`;
  }
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const isIco = targetExt === 'ico';
  const size = isIco ? 64 : 1024;
  const vbMatch = svg.match(/viewBox=["'][\d.\s-]+[\s,]+([\d.]+)[\s,]+([\d.]+)["']/i);
  let w = size;
  let h = size;
  if (!isIco && vbMatch) {
    const vw = parseFloat(vbMatch[1]) || 512;
    const vh = parseFloat(vbMatch[2]) || 512;
    if (vw > 0 && vh > 0) {
      w = size;
      h = Math.max(128, Math.round((size * vh) / vw));
    }
  }

  const img = new Image();
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = url;
  });

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (targetExt === 'jpg' || targetExt === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(url);

  const mime =
    targetExt === 'jpg' || targetExt === 'jpeg'
      ? 'image/jpeg'
      : targetExt === 'webp'
        ? 'image/webp'
        : 'image/png';

  const pngOrImgBlob = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.94));
  if (!isIco) return pngOrImgBlob;

  // Wrap PNG inside a valid 22-byte Windows ICO container
  const pngBytes = new Uint8Array(await pngOrImgBlob.arrayBuffer());
  const icoBuffer = new ArrayBuffer(22 + pngBytes.length);
  const view = new DataView(icoBuffer);
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // ICO type
  view.setUint16(4, 1, true); // Image count = 1
  view.setUint8(6, w >= 256 ? 0 : w); // Width
  view.setUint8(7, h >= 256 ? 0 : h); // Height
  view.setUint8(8, 0); // Color palette
  view.setUint8(9, 0); // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel
  view.setUint32(14, pngBytes.length, true); // Image size
  view.setUint32(18, 22, true); // Offset
  new Uint8Array(icoBuffer, 22).set(pngBytes);

  return new Blob([icoBuffer], { type: 'image/x-icon' });
}

// =====================================================================
// Unified File Builder + Downloader
// =====================================================================
export async function generateFileBlob(filename, content) {
  const ext = getExtensionFromFilename(filename);
  const raw = typeof content === 'string' ? content : JSON.stringify(content, null, 2);

  if (ext === 'pdf') return generatePdfBlob(raw, filename);
  if (ext === 'docx') return generateDocxBlob(raw);
  if (ext === 'doc') return generateWordDocBlob(raw);
  if (ext === 'rtf') return generateRtfBlob(raw);
  if (ext === 'xlsx' || ext === 'xls' || ext === 'ods' || ext === 'csv') return generateSpreadsheetBlob(raw, ext);
  if (ext === 'pptx' || ext === 'ppt') return generatePptxBlob(raw, filename);
  if (ext === 'zip') return generateZipBlob(raw, filename);
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp' || ext === 'ico') {
    return svgToRasterBlob(raw, ext);
  }

  const textBody = ext === 'svg' || ext === 'html' || ext === 'json' || ext === 'xml' || ext === 'yaml' || ext === 'yml'
    ? stripOptionalCodeFence(raw)
    : stripOptionalCodeFence(raw);
  return new Blob([textBody], { type: getMimeTypeForExt(ext) });
}

export async function generateAndDownloadFile(filename, content) {
  const safeName = (filename || 'file.txt').trim().replace(/[<>:"/\\|?*]+/g, '_');
  const blob = await generateFileBlob(safeName, content);
  triggerBlobDownload(blob, safeName);
  return blob;
}

// =====================================================================
// Uploaded File Reader Helper (supports ZIP, DOCX, XLSX, CSV, Text, Code)
// =====================================================================
export async function extractReadableTextFromFile(file) {
  const ext = getExtensionFromFilename(file?.name || '');

  if (ext === 'zip') {
    try {
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter((f) => !f.dir);
      const listLines = entries.slice(0, 60).map((f) => `- ${f.name}`);
      const previews = [];
      for (const entry of entries.slice(0, 8)) {
        const eExt = getExtensionFromFilename(entry.name);
        if (/^(txt|md|json|js|jsx|ts|tsx|html|css|py|java|c|cpp|h|php|sql|sh|xml|yaml|yml|csv|env|ini|toml|svg)$/.test(eExt)) {
          try {
            const txt = await entry.async('string');
            if (txt && txt.length <= 15000) {
              previews.push(`--- ${entry.name} ---\n${txt}`);
            }
          } catch {}
        }
      }
      return `[ZIP Archive: ${file.name} (${entries.length} files)]\nFiles:\n${listLines.join('\n')}${previews.length ? '\n\n' + previews.join('\n\n') : ''}`;
    } catch {
      return `[ZIP Archive: ${file.name} (${file.size} bytes)]`;
    }
  }

  if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const parts = wb.SheetNames.slice(0, 5).map((name) => {
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name]);
        return `[Sheet: ${name}]\n${csv.slice(0, 15000)}`;
      });
      return parts.join('\n\n');
    } catch {
      return `[Spreadsheet: ${file.name} (${file.size} bytes)]`;
    }
  }

  if (ext === 'docx') {
    try {
      const zip = await JSZip.loadAsync(file);
      const docXml = await zip.file('word/document.xml')?.async('string');
      if (docXml) {
        const plain = docXml
          .replace(/<\/w:p>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .trim();
        return plain.slice(0, 25000);
      }
    } catch {}
    return `[Word Document: ${file.name} (${file.size} bytes)]`;
  }

  if (/^(mp4|mov|webm|avi|mkv|m4v|3gp|flv|wmv)$/.test(ext) || file?.type?.startsWith('video/')) {
    return `[Attached Video File: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB, format: .${(ext || 'video').toUpperCase()})]`;
  }

  if (/^(mp3|wav|ogg|m4a|aac|flac|opus|wma)$/.test(ext) || file?.type?.startsWith('audio/')) {
    return `[Attached Audio File: ${file.name} (${(file.size / 1024).toFixed(1)} KB, format: .${(ext || 'audio').toUpperCase()})]`;
  }

  if (ext === 'pdf' || ext === 'doc' || ext === 'ppt' || ext === 'pptx' || ext === 'rar' || ext === '7z') {
    return `[Attached Binary File: ${file.name} (${(file.size / 1024).toFixed(1)} KB, format: .${ext.toUpperCase()})]`;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });
}
