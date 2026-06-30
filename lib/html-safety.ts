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
  "abbr",
  "address",
  "article",
  "aside",
  "b",
  "bdi",
  "bdo",
  "blockquote",
  "body",
  "br",
  "button",
  "canvas",
  "caption",
  "cite",
  "circle",
  "clippath",
  "code",
  "col",
  "colgroup",
  "data",
  "datalist",
  "dd",
  "defs",
  "del",
  "desc",
  "detail",
  "details",
  "dfn",
  "dialog",
  "div",
  "dl",
  "dt",
  "ellipse",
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
  "hr",
  "html",
  "i",
  "img",
  "input",
  "ins",
  "kbd",
  "label",
  "li",
  "line",
  "lineargradient",
  "main",
  "mark",
  "meta",
  "meter",
  "nav",
  "noscript",
  "ol",
  "optgroup",
  "option",
  "output",
  "p",
  "path",
  "polygon",
  "polyline",
  "pre",
  "progress",
  "q",
  "radialgradient",
  "rect",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "script",
  "section",
  "select",
  "small",
  "span",
  "stop",
  "strong",
  "style",
  "sub",
  "summary",
  "sup",
  "svg",
  "table",
  "tbody",
  "td",
  "template",
  "text",
  "textarea",
  "th",
  "thead",
  "time",
  "title",
  "tr",
  "u",
  "ul",
  "var",
  "wbr"
]);

const BLOCKED_UNSUPPORTED_TAGS = new Set([
  "applet",
  "area",
  "audio",
  "base",
  "embed",
  "form",
  "frame",
  "frameset",
  "iframe",
  "link",
  "map",
  "object",
  "param",
  "picture",
  "portal",
  "source",
  "track",
  "video"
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
    if (ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    if (BLOCKED_UNSUPPORTED_TAGS.has(tagName)) {
      return tagName;
    }
  }

  return undefined;
}
