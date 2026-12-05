// Zyron HQ lead scout: finds local businesses with TomTom (free, no card), audits their websites
// and finds the contact emails they publish on them.
// Secrets (Supabase > Edge Functions > Secrets): TOMTOM_API_KEY and PAGESPEED_API_KEY (both free).
// Only signed-in crew members (on allowed_emails) can call it.
import { createClient } from "npm:@supabase/supabase-js@2";

const TT_KEY = Deno.env.get("TOMTOM_API_KEY") ?? "";
const PSI_KEY = Deno.env.get("PAGESPEED_API_KEY") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: member, error } = await sb.rpc("is_member");
    if (error || member !== true) return json({ error: "Only Zyron crew members can use the lead scout." }, 403);

    const body = await req.json().catch(() => ({}));
    if (body.action === "search") return json(await search(clip(body.what, 80), clip(body.where, 80), clip(body.pageToken, 400)));
    if (body.action === "audit") return json(await audit(clip(body.url, 500)));
    if (body.action === "contacts") return json(await contacts(Array.isArray(body.urls) ? body.urls.slice(0, 8).map((x: unknown) => clip(x, 500)) : []));
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

async function tt(path: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ key: TT_KEY, countrySet: "ZA", language: "en-GB", ...params });
  const res = await fetch(`https://api.tomtom.com/search/2/${path}?${qs}`);
  if (res.status === 403 || res.status === 429) throw new Error("TomTom's free monthly searches are used up, or the key isn't valid.");
  if (!res.ok) throw new Error(`TomTom search failed (${res.status})`);
  return await res.json();
}

const PAGE = 50;
async function search(what: string, where: string, pageToken: string) {
  if (!TT_KEY) throw new Error("The TomTom key isn't set up yet (TOMTOM_API_KEY).");
  if (!what) throw new Error("Type what kind of business to look for.");
  const ofs = Math.max(0, Math.min(1900, parseInt(pageToken || "0", 10) || 0));
  const geo: Record<string, string> = {};
  if (where) {
    // Geocoding has its own free allowance, so it doesn't use up searches.
    const g = await tt(`geocode/${encodeURIComponent(where)}.json`, { limit: "1" });
    const r = g.results?.[0];
    if (!r?.position) throw new Error(`Couldn't find "${where}". Try a suburb or city name.`);
    const big = ["Municipality", "CountrySecondarySubdivision", "CountrySubdivision"].includes(r.entityType);
    Object.assign(geo, { lat: String(r.position.lat), lon: String(r.position.lon), radius: big ? "25000" : "6000" });
  }
  const d = await tt(`poiSearch/${encodeURIComponent(what)}.json`, { limit: String(PAGE), ofs: String(ofs), ...geo });
  const places = (d.results ?? []).filter((r: any) => r.poi?.name).map((r: any) => {
    const a = r.address ?? {};
    const area = [a.municipalitySubdivision, a.municipality].filter(Boolean).join(", ");
    const cls = r.poi.classifications?.[0]?.names?.find((n: any) => /^en/i.test(n.nameLocale))?.name ?? r.poi.categories?.[0] ?? "";
    const name = String(r.poi.name);
    const web = String(r.poi.url ?? "").trim();
    return {
      place_id: "tt:" + r.id,
      name,
      address: a.freeformAddress ?? "",
      phone: r.poi.phone ?? "",
      website: web && !/^https?:\/\//i.test(web) ? `https://${web.replace(/^\/+/, "")}` : web,
      maps_url: "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: `${name} ${area || a.freeformAddress || ""}`.trim() }),
      category: cls ? cls.charAt(0).toUpperCase() + cls.slice(1).toLowerCase() : "",
      rating: null,
      reviews: null,
    };
  });
  const total = d.summary?.totalResults ?? 0;
  const next = ofs + PAGE;
  return { places, nextPageToken: next < total && next <= 1900 && places.length ? String(next) : null };
}

function safeUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { throw new Error("That isn't a valid web address."); }
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("Only web addresses can be audited.");
  if (u.port && !["80", "443"].includes(u.port)) throw new Error("That address uses an unusual port.");
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":") || !h.includes("."))
    throw new Error("Only public websites can be audited.");
  u.username = ""; u.password = "";
  return u;
}

const BROWSER_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-ZA,en;q=0.9",
};
async function fetchPage(u: URL, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const res = await fetch(u, { redirect: "follow", signal: ctrl.signal, headers: BROWSER_HEADERS });
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size <= 1_500_000) chunks.push(value); else { reader.cancel(); break; }
    }
    const buf = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
    let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
    return { ok: res.ok, status: res.status, finalUrl: res.url, ms: Date.now() - t0, bytes: size, html: new TextDecoder().decode(buf), type: res.headers.get("content-type") ?? "" };
  } finally { clearTimeout(timer); }
}

async function pagespeed(url: string) {
  const qs = new URLSearchParams({ url, strategy: "mobile" });
  for (const c of ["performance", "seo", "accessibility", "best-practices"]) qs.append("category", c);
  if (PSI_KEY) qs.set("key", PSI_KEY);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${qs}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    const d = await res.json();
    const cat = d?.lighthouseResult?.categories ?? {};
    const au = d?.lighthouseResult?.audits ?? {};
    const pct = (x: any) => (typeof x?.score === "number" ? Math.round(x.score * 100) : null);
    return {
      performance: pct(cat.performance), seo: pct(cat.seo), accessibility: pct(cat.accessibility), bestPractices: pct(cat["best-practices"]),
      lcp: au["largest-contentful-paint"]?.displayValue ?? null,
      fcp: au["first-contentful-paint"]?.displayValue ?? null,
      cls: au["cumulative-layout-shift"]?.displayValue ?? null,
    };
  } catch { return null; } finally { clearTimeout(timer); }
}

// ---------- emails published on the business's own website ----------
const JUNK_EMAIL = /\.(?:png|jpe?g|gif|webp|svg|css|js)$|@(?:[\w.-]*\.)?(?:example|domain|yourdomain|yoursite|sentry|wixpress)\.|^(?:name|yourname|youremail|email|user|username|test|someone)@/i;
function decodeEntities(s: string) {
  return s.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&commat;/gi, "@").replace(/&period;/gi, ".")
    .replace(/\\u0040/gi, "@").replace(/\\u002e/gi, ".")
    .replace(/\s*[\[(]\s*at\s*[\])]\s*/gi, "@").replace(/\s*[\[(]\s*dot\s*[\])]\s*/gi, ".");
}
function cfDecode(hex: string) { // Cloudflare hides emails as data-cfemail="..."
  const k = parseInt(hex.slice(0, 2), 16);
  let out = "";
  for (let i = 2; i + 1 < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ k);
  return out;
}
function extractEmails(html: string, host: string): string[] {
  const text = decodeEntities(html);
  const found: string[] = [];
  for (const m of text.matchAll(/data-cfemail=["']([0-9a-f]{4,200})["']/gi)) found.push(cfDecode(m[1]));
  for (const m of text.matchAll(/mailto:([^"'?\s>]+)/gi)) { try { found.push(decodeURIComponent(m[1])); } catch { found.push(m[1]); } }
  for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}/g)) found.push(m[0]);
  const site = host.toLowerCase().replace(/^www\./, "");
  const own = (e: string) => e.endsWith("@" + site) || e.endsWith("." + site);
  return [...new Set(found.map((e) => e.trim().toLowerCase().replace(/^(?:%20|u003[ce])+/, "").replace(/^\.+|\.+$/g, "")))]
    .filter((e) => e.length <= 120 && /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}$/.test(e) && !JUNK_EMAIL.test(e))
    .sort((x, y) => Number(own(y)) - Number(own(x)))
    .slice(0, 5);
}
function contactUrls(html: string, base: URL): URL[] {
  const home = base.hostname.replace(/^www\./, "");
  const out = new Map<string, URL>();
  for (const m of html.matchAll(/<a\b[^>]*?href=["']([^"'#]+)["'][^>]*>([\s\S]{0,300}?)<\/a>/gi)) {
    if (out.size >= 2) break;
    if (!/contact|get-in-touch|reach-us|enquir/i.test(m[1] + " " + m[2].replace(/<[^>]+>/g, " "))) continue;
    try {
      const u = new URL(decodeEntities(m[1]), base);
      if (!/^https?:$/.test(u.protocol) || u.hostname.replace(/^www\./, "") !== home) continue;
      const safe = safeUrl(u.toString());
      if (safe.pathname !== base.pathname) out.set(safe.pathname, safe);
    } catch { continue; }
  }
  if (!out.size) for (const path of ["/contact-us", "/contact"]) out.set(path, new URL(path, base.origin));
  return [...out.values()];
}
function socialLinks(html: string) {
  const fb = html.match(/https?:\/\/(?:www\.|m\.|web\.)?facebook\.com\/(?!sharer|share|plugins|dialog|tr[/?]|login|policies|policy|privacy|help|groups\/?["'])[A-Za-z0-9.\-_/%]+/i)?.[0] ?? null;
  const ig = html.match(/https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|explore|accounts|reel)[A-Za-z0-9._]+/i)?.[0] ?? null;
  return { facebook: fb && fb.length <= 200 ? fb : null, instagram: ig && ig.length <= 200 ? ig : null };
}
const isBlocked = (p: { status: number; html: string }) =>
  [401, 403, 429, 503].includes(p.status) || /<title>\s*(?:just a moment|attention required|access denied|403 forbidden)/i.test(p.html.slice(0, 5000));
async function contactsFor(html: string, finalUrl: string) {
  const base = new URL(finalUrl);
  let emails = extractEmails(html, base.hostname);
  const social = socialLinks(html);
  let contactPage: string | null = null;
  let tried = 0;
  if (!emails.length) {
    const pages = contactUrls(html, base);
    tried = pages.length;
    const got = await Promise.all(pages.map((u) => fetchPage(u, 8000).then((p) => ({ u, p })).catch(() => null)));
    for (const g of got) {
      if (!g || !g.p.ok) continue;
      const found = extractEmails(g.p.html, base.hostname);
      if (!social.facebook || !social.instagram) { const s2 = socialLinks(g.p.html); social.facebook ||= s2.facebook; social.instagram ||= s2.instagram; }
      if (found.length && !emails.length) { emails = found; contactPage = g.u.toString(); }
    }
  }
  return { emails, contactPage, tried, ...social };
}
async function contacts(urls: string[]) {
  const results: Record<string, { emails: string[]; error?: string; blocked?: boolean; facebook?: string | null; instagram?: string | null }> = {};
  await Promise.all(urls.filter(Boolean).map(async (raw) => {
    let host = raw;
    try {
      const u = safeUrl(raw); host = u.hostname;
      const page = await fetchPage(u);
      if (isBlocked(page)) {
        results[raw] = { emails: [], blocked: true };
        console.log(JSON.stringify({ host, status: page.status, blocked: true }));
        return;
      }
      const c = await contactsFor(page.html, page.finalUrl || raw);
      results[raw] = { emails: c.emails, facebook: c.facebook, instagram: c.instagram };
      // No addresses in the logs, only counts.
      console.log(JSON.stringify({ host, status: page.status, kb: Math.round(page.bytes / 1024), emails: c.emails.length, extraPages: c.tried, fb: !!c.facebook, ig: !!c.instagram }));
    } catch (e) {
      results[raw] = { emails: [], error: "Couldn't open the website" };
      console.log(JSON.stringify({ host, error: String((e as Error)?.message || e).slice(0, 80) }));
    }
  }));
  return { results };
}

async function audit(raw: string) {
  const u = safeUrl(raw);
  const psiP = pagespeed(u.toString());
  const page = await fetchPage(u).catch((e) => ({ error: String(e?.message || e) }));
  if ("error" in page) return { url: u.toString(), reachable: false, error: "The website didn't load", psi: await psiP, emails: [], checkedAt: new Date().toISOString() };
  const found = await contactsFor(page.html, page.finalUrl || u.toString()).catch(() => ({ emails: [] as string[], contactPage: null, facebook: null, instagram: null }));
  const psi = await psiP;
  const html = page.html;
  const low = html.toLowerCase();
  const get = (re: RegExp) => (html.match(re)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const title = get(/<title[^>]*>([\s\S]*?)<\/title>/i).slice(0, 200);
  const metaDesc = get(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) || get(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const noAlt = imgs.filter((t) => !/\balt\s*=\s*["'][^"']+["']/i.test(t)).length;
  const years = [...html.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?((?:19|20)\d{2})/gi)].map((m) => Number(m[1]));
  const builder = [["wix.com", "Wix"], ["wordpress", "WordPress"], ["squarespace", "Squarespace"], ["shopify", "Shopify"], ["webflow", "Webflow"], ["godaddy", "GoDaddy"], ["weebly", "Weebly"], ["sites.google.com", "Google Sites"], ["jimdo", "Jimdo"]].find(([k]) => low.includes(k))?.[1] ?? null;
  const finalHttps = page.finalUrl.startsWith("https://");
  return {
    url: u.toString(), finalUrl: page.finalUrl, reachable: true, status: page.status, ok: page.ok, ms: page.ms, kb: Math.round(page.bytes / 1024),
    https: finalHttps,
    mixedContent: finalHttps && /(?:src|href)=["']http:\/\/[^"']+\.(?:js|css|png|jpe?g|gif|webp)/i.test(html),
    title, titleLength: title.length, metaDescription: metaDesc.slice(0, 300),
    viewport: /<meta[^>]+name=["']viewport["']/i.test(html),
    h1: (html.match(/<h1\b/gi) ?? []).length,
    images: imgs.length, imagesMissingAlt: noAlt,
    ogImage: /<meta[^>]+property=["']og:image["']/i.test(html),
    structuredData: /application\/ld\+json/i.test(html),
    favicon: /<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(html),
    phoneLink: /href=["']tel:/i.test(html),
    whatsapp: /wa\.me\/|api\.whatsapp\.com|whatsapp:\/\//i.test(html),
    emailLink: /href=["']mailto:/i.test(html),
    form: /<form\b/i.test(html),
    facebook: /facebook\.com\//i.test(html), instagram: /instagram\.com\//i.test(html),
    mapEmbed: /google\.com\/maps|maps\.google\./i.test(html),
    lang: /<html[^>]+lang=/i.test(html),
    noindex: /<meta[^>]+name=["']robots["'][^>]*noindex/i.test(html),
    copyrightYear: years.length ? Math.max(...years) : null,
    builder,
    emails: found.emails, contactPage: found.contactPage, facebookUrl: found.facebook, instagramUrl: found.instagram, blocked: isBlocked(page),
    psi,
    checkedAt: new Date().toISOString(),
  };
}
