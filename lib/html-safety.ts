type HtmlSafetyResult = { ok: true } | { ok: false; reason: string };

const FORBIDDEN_TAGS = [
  /<form[\s>]/i,
  /<iframe[\s>]/i,
  /<object[\s>]/i,
  /<embed[\s>]/i,
  /<base[\s>]/i,
  /<meta[^>]+http-equiv/i
];

const ALLOWED_TAGS = new Set([
  "a",
  "article",
  "body",
  "br",
  "button",
  "caption",
  "circle",
  "div",
  "em",
  "figcaption",
  "figure",
  "footer",
  "g",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "html",
  "img",
  "input",
  "label",
  "li",
  "line",
  "main",
  "meta",
  "nav",
  "ol",
  "p",
  "path",
  "polygon",
  "polyline",
  "rect",
  "script",
  "section",
  "small",
  "span",
  "strong",
  "style",
  "summary",
  "svg",
  "table",
  "tbody",
  "td",
  "text",
  "th",
  "thead",
  "title",
  "tr",
  "ul"
]);

const FORBIDDEN_PATTERNS = [
  {
    pattern: /<script[^>]+\bsrc\s*=/i,
    reason: "Generated HTML cannot include external script tags."
  },
  {
    pattern: /<link[^>]+\bhref\s*=/i,
    reason:
      "Generated HTML cannot include external stylesheets or preload links."
  },
  {
    pattern:
      /\b(?:src|href|poster)\s*=\s*["']\s*(?:https?:|\/\/|data:)/i,
    reason:
      "Generated HTML cannot include network or data URL loading attributes."
  },
  {
    pattern: /url\s*\(\s*["']?\s*(?:https?:|\/\/|data:)/i,
    reason: "Generated HTML cannot include network-loading CSS URLs."
  },
  {
    pattern: /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/i,
    reason: "Generated HTML cannot make network requests."
  },
  {
    pattern: /\b(?:localStorage|sessionStorage|indexedDB|caches)\b/i,
    reason: "Generated HTML cannot use browser storage APIs."
  },
  {
    pattern: /\b(?:window|globalThis|self)\.top\b/i,
    reason: "Generated HTML cannot access top-window navigation."
  },
  {
    pattern:
      /\b(?:window|globalThis|self|parent|top)\s*\.\s*open\s*\(|\b(?:window|globalThis|self|parent|top|document)\s*\.\s*location\b|\blocation\s*\.\s*(?:href|assign|replace|reload)\b/i,
    reason: "Generated HTML cannot trigger navigation or popups."
  },
  {
    pattern: /\bon(?:submit|load|error)\s*=/i,
    reason: "Generated HTML cannot use submit/load/error inline handlers."
  }
];

export function validateGeneratedHtml(html: string): HtmlSafetyResult {
  const value = html.trim();
  if (!value) {
    return { ok: false, reason: "Generated HTML is empty." };
  }

  for (const tag of FORBIDDEN_TAGS) {
    if (tag.test(value)) {
      return {
        ok: false,
        reason:
          "Generated HTML cannot include forms, nested frames, embeds, base tags, or HTTP-equivalent meta tags."
      };
    }
  }

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.pattern.test(value)) {
      return { ok: false, reason: rule.reason };
    }
  }

  const unsupportedTag = findUnsupportedTag(value);
  if (unsupportedTag) {
    return { ok: false, reason: `Unsupported HTML tag: ${unsupportedTag}.` };
  }

  return { ok: true };
}

function findUnsupportedTag(html: string): string | undefined {
  const tagPattern = /<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)\b/g;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(html)) !== null) {
    const tagName = match[1].toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) {
      return tagName;
    }
  }

  return undefined;
}
