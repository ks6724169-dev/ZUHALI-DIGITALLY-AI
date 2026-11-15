/**
 * Converts raw AI markdown/widget output into clean, natural spoken text
 * matching what the user actually sees on screen (no "*", "#", "`", "|", URLs, or code syntax).
 */

function cleanLatexToSpeech(expr) {
  if (!expr) return '';
  return expr
    .replace(/\\frac\s*\{([^}]*)\}\s*\{([^}]*)\}/g, '$1 by $2')
    .replace(/\\sqrt\s*\{([^}]*)\}/g, 'square root of $1')
    .replace(/\\text\s*\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\s*\{([^}]*)\}/g, '$1')
    .replace(/\\mathbf\s*\{([^}]*)\}/g, '$1')
    .replace(/\\times/g, ' times ')
    .replace(/\\cdot/g, ' dot ')
    .replace(/\\div/g, ' divided by ')
    .replace(/\\pm/g, ' plus or minus ')
    .replace(/\\leq?/g, ' less than or equal to ')
    .replace(/\\geq?/g, ' greater than or equal to ')
    .replace(/\\neq?/g, ' not equal to ')
    .replace(/\\approx/g, ' approximately ')
    .replace(/\\infty/g, ' infinity ')
    .replace(/\\pi/g, ' pi ')
    .replace(/\\theta/g, ' theta ')
    .replace(/\\alpha/g, ' alpha ')
    .replace(/\\beta/g, ' beta ')
    .replace(/\\gamma/g, ' gamma ')
    .replace(/\\delta/g, ' delta ')
    .replace(/\\rightarrow|\\to/g, ' to ')
    .replace(/\^2\b/g, ' squared')
    .replace(/\^3\b/g, ' cubed')
    .replace(/\^\{([^}]*)\}/g, ' to the power $1')
    .replace(/_\{([^}]*)\}/g, ' $1')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function quizBlockToSpeech(block) {
  const lines = String(block || '').split('\n');
  const out = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('title:')) {
      const title = trimmed.slice(6).trim();
      if (title) out.push(`${title}.`);
    } else if (lower.startsWith('subtitle:')) {
      const sub = trimmed.slice(9).trim();
      if (sub) out.push(`${sub}.`);
    } else if (
      lower.startsWith('category:') ||
      lower.startsWith('correct:') ||
      lower.startsWith('answer:') ||
      lower.startsWith('explanation:') ||
      lower.startsWith('vyakhya:') ||
      lower.startsWith('विवरण:')
    ) {
      // Hidden until user answers on QuizCard, so do not spoil in TTS
      continue;
    } else if (lower.startsWith('question:') || trimmed.match(/^(?:Q\d*:?|प्रश्न\s*\d*:?|\d+[\.\)])/i)) {
      const qText = trimmed
        .replace(/^(?:Q\d*:?|प्रश्न\s*\d*:?)\s*/i, '')
        .replace(/^question:\s*/i, '')
        .trim();
      if (qText) out.push(qText);
    } else if (trimmed.match(/^[A-E][\.\)]/i) || trimmed.startsWith('-') || trimmed.startsWith('*')) {
      const cleanOpt = trimmed
        .replace(/^[A-E][\.\)]\s*/i, '')
        .replace(/^[-*]\s*/, '')
        .replace(/\[correct\]|\(correct\)|\[x\]/gi, '')
        .trim();
      if (cleanOpt) out.push(cleanOpt);
    }
  }
  return out.join('\n');
}

function choiceBlockToSpeech(block) {
  const lines = String(block || '').split('\n');
  const out = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('title:')) {
      const title = trimmed.slice(6).trim();
      if (title) out.push(`${title}.`);
    } else if (lower.startsWith('button:')) {
      continue;
    } else if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
      const opt = trimmed
        .replace(/^[-*]\s*/, '')
        .replace(/^(\[x\]|\[ \]|\(selected\))\s*/i, '')
        .trim();
      if (opt) out.push(opt);
    }
  }
  return out.join('\n');
}

export function toSpokenText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  let s = rawText;

  // 1. Strip legacy media tokens
  s = s.replace(/:::videos\s*[\s\S]*?:::/gi, '');
  s = s.replace(/:::images\s*[\s\S]*?:::/gi, '');

  // 2. Replace :::artifact{...} blocks cleanly
  s = s.replace(/:::artifact\{([^}]+)\}[\r\n]+([\s\S]*?)(?::::|$)/g, (_, attrStr) => {
    const titleMatch = attrStr.match(/title=["']([^"']+)["']/i);
    return titleMatch?.[1] ? `\n${titleMatch[1]}.\n` : '\nInteractive artifact.\n';
  });

  // 2.5 Replace :::terminal{...} blocks cleanly
  s = s.replace(/:::terminal\{([^}]+)\}(?:[\r\n]+([\s\S]*?))?(?::::|$)/g, (_, attrStr) => {
    const titleMatch = attrStr.match(/title=["']([^"']+)["']/i);
    return titleMatch?.[1] ? `\n${titleMatch[1]}.\n` : '\nTerminal command executed.\n';
  });

  // 3. Replace :::file{...} blocks cleanly
  s = s.replace(/:::file\{([^}]+)\}[\r\n]+([\s\S]*?)(?:\r?\n[ \t]*:::[ \t]*\\?[ \t]*|$)/g, (_, attrStr) => {
    const nameMatch = attrStr.match(/(?:name|filename)=["']([^"']+)["']/i);
    return nameMatch?.[1] ? `\nFile ${nameMatch[1]}.\n` : '\nDownloadable file.\n';
  });

  // 4. Convert interactive quiz / flashcard / choice blocks to visible text
  s = s.replace(/(?:```quiz|:::quiz|```flashcard|:::flashcard)\r?\n([\s\S]*?)(?:```|:::)/gi, (_, block) => {
    return `\n${quizBlockToSpeech(block)}\n`;
  });
  s = s.replace(/(?:```choice|:::choice)\r?\n([\s\S]*?)(?:```|:::)/gi, (_, block) => {
    return `\n${choiceBlockToSpeech(block)}\n`;
  });

  // 5. Replace fenced code / diagram / 3D / chart blocks cleanly
  s = s.replace(/```([a-zA-Z0-9_+#-]*)\r?\n([\s\S]*?)```/g, (_, lang, code) => {
    const langLower = (lang || '').toLowerCase().trim();
    const body = code || '';
    if (langLower === 'mermaid') return '\nFlowchart diagram.\n';
    if (['chart', 'recharts', 'graph'].includes(langLower)) return '\nData chart.\n';
    if (['3d', '3dcard', 'three', 'threejs', 'webgl'].includes(langLower) || body.includes('THREE.')) {
      return '\nInteractive 3D model.\n';
    }
    if (langLower === 'svg' || body.trim().startsWith('<svg')) return '\nDiagram.\n';
    return '\nCode block.\n';
  });
  // Handle unclosed trailing code fence during edge cases
  s = s.replace(/```[\s\S]*$/g, '');

  // 6. Convert LaTeX math to spoken form
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => ` ${cleanLatexToSpeech(m)} `);
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => ` ${cleanLatexToSpeech(m)} `);
  s = s.replace(/(^|[^\\])\$([^\$\n]+?)\$/g, (_, prefix, m) => `${prefix} ${cleanLatexToSpeech(m)} `);
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => ` ${cleanLatexToSpeech(m)} `);

  // 7. Convert markdown images & links to readable labels only
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

  // 8. Strip bare URLs so TTS does not spell out https://...
  s = s.replace(/https?:\/\/\S+/gi, '');

  // 9. Strip HTML tags if any inline HTML is present
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<[^>]+>/g, ' ');

  // 10. Clean markdown table separator rows and pipes
  s = s
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      // Skip table divider rows like |---|---| or | :---: | :--- |
      if (/^\|?[\s:|\-]{3,}\|?$/.test(trimmed) && trimmed.includes('-')) {
        return '';
      }
      // Convert table rows "| A | B | C |" -> "A, B, C."
      if (trimmed.includes('|') && (trimmed.startsWith('|') || trimmed.split('|').length >= 3)) {
        const cells = trimmed
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
          .filter(Boolean);
        return cells.length > 0 ? `${cells.join(', ')}.` : '';
      }
      return line;
    })
    .join('\n');

  // 11. Strip horizontal rules (---, ***, ___)
  s = s.replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, '');

  // 12. Strip headings (#), blockquotes (>), and bullet/checkbox prefixes (-, *, +, [x])
  s = s.replace(/^[ \t]*#{1,6}[ \t]+/gm, '');
  s = s.replace(/^[ \t]*>[ \t]?/gm, '');
  s = s.replace(/^[ \t]*(?:[-*+•]|\[[xX ]\])[ \t]+/gm, '');
  s = s.replace(/\[[xX ]\]/g, '');

  // 13. Unwrap bold, italic, strikethrough, inline code
  s = s.replace(/`([^`]+)`/g, '$1');
  s = s.replace(/\*\*\*([\s\S]+?)\*\*\*/g, '$1');
  s = s.replace(/\*\*([\s\S]+?)\*\*/g, '$1');
  s = s.replace(/\*([^\*\n]+?)\*/g, '$1');
  s = s.replace(/___([\s\S]+?)___/g, '$1');
  s = s.replace(/__([\s\S]+?)__/g, '$1');
  s = s.replace(/(^|\s)_([^_\n]+?)_(?=\s|[.,!?;:]|$)/g, '$1$2');
  s = s.replace(/~~([\s\S]+?)~~/g, '$1');

  // 14. Remove any leftover raw markdown/formatting symbols that TTS reads aloud (like * -> "tarakan")
  s = s.replace(/[*`~#^|]/g, '');
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1');

  // 15. Normalize lines into natural sentences with pauses
  const cleanLines = s
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((l) => (/[।.!?…,;:]$/.test(l) ? l : `${l}.`));

  return cleanLines
    .join(' ')
    .replace(/\s+([,.;:!?।])/g, '$1')
    .replace(/([।.!?]){2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitSpeechChunks(text, maxLen = 220) {
  if (!text) return [];
  if (text.length <= maxLen) return [text];

  const sentences = text.split(/(?<=[।.!?])\s+/);
  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    if ((current ? `${current} ${trimmed}` : trimmed).length <= maxLen) {
      current = current ? `${current} ${trimmed}` : trimmed;
    } else {
      if (current) chunks.push(current);
      if (trimmed.length <= maxLen) {
        current = trimmed;
      } else {
        // Split very long sentence cleanly on commas or word boundaries
        const words = trimmed.split(/\s+/);
        let part = '';
        for (const word of words) {
          if ((part ? `${part} ${word}` : word).length <= maxLen) {
            part = part ? `${part} ${word}` : word;
          } else {
            if (part) chunks.push(part);
            part = word;
          }
        }
        current = part;
      }
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export function detectSpeechLang(text) {
  if (!text) return 'en-US';
  return /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-US';
}
