/**
 * Pure parser for cleaning and structuring AI responses into display blocks
 * without raw Markdown symbols (**, ###, *, `, ---).
 */

const BLOCK_HEADING_RE = /^#{1,6}\s+(.+)$/;
const BULLET_LINE_RE = /^\s*(?:[-*•●▪▫])\s+(.+)$/;
const ORDERED_LINE_RE = /^\s*([0-9٠-٩]+)[.)\-:]\s+(.+)$/;
const QUOTE_LINE_RE = /^\s*>\s?(.*)$/;
const HR_LINE_RE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const CODE_FENCE_RE = /^\s*```([a-zA-Z0-9_-]*)\s*$/;

function cleanStraySymbols(text) {
  return String(text || "")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/(^|\s)\*{1,3}(?=\s|$)/g, "$1")
    .replace(/(^|\s)#{1,6}(?=\s|$)/g, "$1")
    .trim();
}

/**
 * Splits a single line into safe inline spans: text | bold | code.
 * Strips any stray unmatched ** or * or ` symbols cleanly.
 */
export function parseInlineTokens(line = "") {
  const input = String(line || "");
  if (!input) return [];

  const tokens = [];
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const plain = input.slice(lastIndex, match.index).replace(/\*\*/g, "");
      if (plain) tokens.push({ type: "text", value: plain });
    }

    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push({ type: "bold", value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("__") && raw.endsWith("__")) {
      tokens.push({ type: "bold", value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push({ type: "code", value: raw.slice(1, -1).trim() });
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push({ type: "bold", value: raw.slice(1, -1).trim() });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    const tail = input.slice(lastIndex).replace(/\*\*/g, "");
    if (tail) tokens.push({ type: "text", value: tail });
  }

  return tokens
    .map((tok) => ({
      ...tok,
      value: tok.type === "text" ? tok.value.replace(/(^|\s)\*(?=\s|$)/g, "$1") : tok.value,
    }))
    .filter((tok) => tok.value.length > 0);
}

/**
 * Parses an AI reply string into structured display blocks.
 */
export function parseAiBlocks(rawText = "") {
  const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = CODE_FENCE_RE.exec(rawLine);
    if (fenceMatch) {
      const lang = fenceMatch[1] || "";
      const codeLines = [];
      i += 1;
      while (i < lines.length && !CODE_FENCE_RE.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      const code = codeLines.join("\n").trim();
      if (code) blocks.push({ type: "code", lang, content: code });
      continue;
    }

    // Horizontal rule
    if (HR_LINE_RE.test(trimmed)) {
      blocks.push({ type: "divider" });
      i += 1;
      continue;
    }

    // Heading (### Title)
    const headingMatch = BLOCK_HEADING_RE.exec(trimmed);
    if (headingMatch) {
      const text = cleanStraySymbols(headingMatch[1].replace(/\*+/g, ""));
      if (text) blocks.push({ type: "heading", content: text });
      i += 1;
      continue;
    }

    // Standalone bold line ending with ":" acts as a clean subheading
    if (/^\*\*[^*]{2,90}:?\*\*$/.test(trimmed)) {
      const text = cleanStraySymbols(trimmed.slice(2, -2));
      if (text) blocks.push({ type: "heading", content: text });
      i += 1;
      continue;
    }

    // Bullet list group
    if (BULLET_LINE_RE.test(rawLine)) {
      const items = [];
      while (i < lines.length && BULLET_LINE_RE.test(lines[i])) {
        const m = BULLET_LINE_RE.exec(lines[i]);
        if (m && m[1].trim()) items.push(cleanStraySymbols(m[1]));
        i += 1;
      }
      if (items.length) blocks.push({ type: "ul", items });
      continue;
    }

    // Numbered list group
    if (ORDERED_LINE_RE.test(rawLine)) {
      const items = [];
      while (i < lines.length && ORDERED_LINE_RE.test(lines[i])) {
        const m = ORDERED_LINE_RE.exec(lines[i]);
        if (m && m[2].trim()) {
          items.push({ num: m[1], text: cleanStraySymbols(m[2]) });
        }
        i += 1;
      }
      if (items.length) blocks.push({ type: "ol", items });
      continue;
    }

    // Blockquote group
    if (QUOTE_LINE_RE.test(rawLine)) {
      const quoteLines = [];
      while (i < lines.length && QUOTE_LINE_RE.test(lines[i])) {
        const m = QUOTE_LINE_RE.exec(lines[i]);
        if (m && m[1].trim()) quoteLines.push(cleanStraySymbols(m[1]));
        i += 1;
      }
      if (quoteLines.length) blocks.push({ type: "quote", content: quoteLines.join(" ") });
      continue;
    }

    // Regular paragraph (merge consecutive plain lines until blank or structural marker)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !BLOCK_HEADING_RE.test(lines[i].trim()) &&
      !BULLET_LINE_RE.test(lines[i]) &&
      !ORDERED_LINE_RE.test(lines[i]) &&
      !QUOTE_LINE_RE.test(lines[i]) &&
      !HR_LINE_RE.test(lines[i].trim()) &&
      !CODE_FENCE_RE.test(lines[i]) &&
      !/^\*\*[^*]{2,90}:?\*\*$/.test(lines[i].trim())
    ) {
      paraLines.push(cleanStraySymbols(lines[i].trim()));
      i += 1;
    }
    const merged = paraLines.join(" ").trim();
    if (merged) blocks.push({ type: "p", content: merged });
  }

  return blocks;
}

/**
 * Strips raw Markdown syntax cleanly for clipboard copying.
 */
export function stripMarkdownForCopy(rawText = "") {
  return String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "• ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
