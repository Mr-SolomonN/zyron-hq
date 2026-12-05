// Zyron HQ lead scout: finds businesses on Google Maps and audits their websites.
// Secrets (Supabase > Edge Functions > Secrets): GOOGLE_MAPS_API_KEY, optional PAGESPEED_API_KEY.
// Only signed-in crew members (on allowed_emails) can call it.
import { createClient } from "npm:@supabase/supabase-js@2";

const MAPS_KEY = Deno.env.get("GOOGLE_MAPS_API_KEY") ?? "";
const PSI_KEY = Deno.env.get("PAGESPEED_API_KEY") ?? MAPS_KEY;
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
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

async function search(what: string, where: string, pageToken: string) {
  if (!MAPS_KEY) throw new Error("The Google Maps key isn't set up yet (GOOGLE_MAPS_API_KEY).");
  if (!what) throw new Error("Type what kind of business to look for.");
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": MAPS_KEY,
      "X-Goog-FieldMask": [
        "places.id", "places.displayName", "places.formattedAddress", "places.websiteUri",
        "places.nationalPhoneNumber", "places.rating", "places.userRatingCount", "places.googleMapsUri",
        "places.businessStatus", "places.primaryTypeDisplayName", "nextPageToken",
      ].join(","),
    },
    body: JSON.stringify({
      textQuery: where ? `${what} in ${where}` : what,
      regionCode: "ZA", languageCode: "en", pageSize: 20,
      ...(pageToken ? { pageToken } : {}),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Google Maps search failed (${res.status})`);
  const places = (data.places ?? [])
    .filter((p: any) => p.businessStatus !== "CLOSED_PERMANENTLY")
    .map((p: any) => ({
      place_id: p.id,
      name: p.displayName?.text ?? "Unnamed business",
      address: p.formattedAddress ?? "",
      phone: p.nationalPhoneNumber ?? "",
      website: p.websiteUri ?? "",
      maps_url: p.googleMapsUri ?? "",
      category: p.primaryTypeDisplayName?.text ?? "",
      rating: p.rating ?? null,
      reviews: p.userRatingCount ?? null,
    }));
  return { places, nextPageToken: data.nextPageToken ?? null };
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

async function fetchPage(u: URL) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  const t0 = Date.now();
  try {
    const res = await fetch(u, { redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; ZyronLeadScout/1.0)", "Accept": "text/html" } });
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

async function audit(raw: string) {
  const u = safeUrl(raw);
  const [page, psi] = await Promise.all([fetchPage(u).catch((e) => ({ error: String(e?.message || e) })), pagespeed(u.toString())]);
  if ("error" in page) return { url: u.toString(), reachable: false, error: "The website didn't load", psi, checkedAt: new Date().toISOString() };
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
    psi,
    checkedAt: new Date().toISOString(),
  };
}
