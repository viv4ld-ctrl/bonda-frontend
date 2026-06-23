import { NextResponse } from "next/server";
import { GITBOOK_ORIGIN, gitbookThreatUrl, isValidDa, isValidSid } from "@/lib/gitbook";

export const revalidate = 3600; // 1h ISR on the upstream fetch

type Cached = { title: string; html: string; ts: number };
const CACHE = new Map<string, Cached>();
const TTL = 60 * 60 * 1000; // 1h in-memory

const ALLOWED_TAGS = new Set([
  "h1", "h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "b", "em", "i",
  "code", "pre", "blockquote", "a", "table", "thead", "tbody", "tr", "th", "td",
  "hr", "br", "img", "figure", "figcaption",
]);

function absolutize(url: string): string {
  if (/^https?:/i.test(url)) return url;
  if (url.startsWith("//")) return "https:" + url;
  if (url.startsWith("/")) return GITBOOK_ORIGIN + url;
  return url;
}

/** Extract the page title from <title> or the first <h1>. */
function extractTitle(html: string): string {
  const t = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "";
  return t.replace(/\s*\|\s*bonda\s*$/i, "").trim();
}

/**
 * Keep only the wanted <h2> sections (plus the leading <h1>). The threat pages
 * carry Summary / Description / Proof of Concept / Impact / Recommendation; the
 * panel shows only Summary + Impact and points readers to GitBook for the rest.
 */
function pickSections(html: string, wanted: string[]): string {
  const want = new Set(wanted.map((w) => w.toLowerCase()));
  const h1 = html.match(/<h1>[\s\S]*?<\/h1>/i)?.[0] ?? "";
  const parts = html.split(/(?=<h2>)/i);
  const kept = parts.filter((p) => {
    const title = p.match(/^<h2>([\s\S]*?)<\/h2>/i)?.[1];
    return title ? want.has(title.trim().toLowerCase()) : false;
  });
  if (kept.length === 0) return html; // unknown layout → keep everything
  let out = (h1 + kept.join("")).trim();
  // Drop the CVSS 3.1 <h3> subsection (score/vector/metric dump) — the panel
  // surfaces severity via chips and points to GitBook for full scoring.
  out = out.replace(/<h3>\s*CVSS[\s\S]*?(?=<h2>|<h3>|$)/gi, "");
  return out.trim();
}

/** Pull the <main> article and reduce it to a safe, class-free tag whitelist. */
function sanitizeMain(html: string): string {
  let inner = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? "";
  if (!inner) return "";

  // Drop chrome blocks with their content.
  inner = inner.replace(
    /<(script|style|svg|noscript|button|form|nav|footer|aside)\b[\s\S]*?<\/\1>/gi,
    "",
  );

  // Whitelist-transform every remaining tag (strips all classes/handlers).
  inner = inner.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)\/?>/g, (_m, slash, rawTag, attrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (slash) return `</${tag}>`;
    if (tag === "a") {
      const href = attrs.match(/href\s*=\s*"([^"]*)"/i)?.[1] ?? "";
      const safe = /^(https?:|\/)/i.test(href) ? absolutize(href) : "";
      return safe ? `<a href="${safe}" target="_blank" rel="noopener noreferrer">` : "<a>";
    }
    if (tag === "img") {
      const src = attrs.match(/src\s*=\s*"([^"]*)"/i)?.[1] ?? "";
      const alt = attrs.match(/alt\s*=\s*"([^"]*)"/i)?.[1] ?? "";
      const safe = /^(https?:|\/)/i.test(src) ? absolutize(src) : "";
      return safe ? `<img src="${safe}" alt="${alt.replace(/"/g, "&quot;")}" loading="lazy">` : "";
    }
    return `<${tag}>`;
  });

  // Tidy: drop empty anchors (heading permalinks), empty paragraphs, runaway ws.
  inner = inner
    .replace(/<a>\s*<\/a>/g, "")
    .replace(/<p>\s*<\/p>/g, "")
    .replace(/\n{3,}/g, "\n\n");
  return inner.trim();
}

export async function GET(
  _req: Request,
  { params }: { params: { da: string; sid: string } },
) {
  const da = params.da.toLowerCase();
  const sid = params.sid.toLowerCase();

  if (!isValidDa(da) || !isValidSid(sid)) {
    return NextResponse.json({ error: "invalid da/sid" }, { status: 400 });
  }

  const key = `${da}/${sid}`;
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.ts < TTL) {
    return NextResponse.json({ title: hit.title, html: hit.html, source: gitbookThreatUrl(da, sid) });
  }

  const url = gitbookThreatUrl(da, sid);
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "bonda-observatory/1.0" },
      next: { revalidate },
    });
    if (!res.ok) {
      return NextResponse.json({ error: `upstream ${res.status}`, source: url }, { status: 502 });
    }
    const raw = await res.text();
    const html = pickSections(sanitizeMain(raw), ["summary", "impact"]);
    const title = extractTitle(raw);
    if (!html) {
      return NextResponse.json({ error: "no content extracted", source: url }, { status: 502 });
    }
    CACHE.set(key, { title, html, ts: Date.now() });
    return NextResponse.json({ title, html, source: url });
  } catch {
    return NextResponse.json({ error: "fetch failed", source: url }, { status: 502 });
  }
}
