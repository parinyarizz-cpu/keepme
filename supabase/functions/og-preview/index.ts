// KeepMe — og-preview
// Reads a link's preview (title, caption, page name, image, playable video URL).
// Body: { url, id, meta_only? }   Auth: the signed-in user's JWT (RLS applies).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const UAS = [
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  "Twitterbot/1.0",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
];
const ent = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
function meta(html: string, key: string): string {
  const k = key.replace(/[:.]/g, (c) => "\\" + c);
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, "i").exec(html);
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, "i").exec(html);
  return ent(((a || b) || [])[1] || "").trim();
}
const GENERIC = /^(facebook|log in|log into facebook|เข้าสู่ระบบ.*|video|watch|reels?|instagram|tiktok.*|youtube)$/i;
const FB_VIDEO = /facebook\.com\/(reel\/\d+|watch\/?\?v=\d+|[^/]+\/videos\/\d+|.*\/videos\/\d+)/i;

async function readPage(url: string) {
  for (const ua of UAS) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": ua, "Accept-Language": "th,en;q=0.8" }, redirect: "follow" });
      const html = (await r.text()).slice(0, 600_000);
      const m = {
        image: meta(html, "og:image") || meta(html, "twitter:image"),
        title: meta(html, "og:title") || meta(html, "twitter:title") || ent(((/<title[^>]*>([^<]*)<\/title>/i.exec(html)) || [])[1] || "").trim(),
        description: meta(html, "og:description") || meta(html, "twitter:description") || meta(html, "description"),
        site: meta(html, "og:site_name"),
        canon: meta(html, "og:url") || r.url,
      };
      if (m.image || (m.title && !GENERIC.test(m.title)) || m.description) return m;
    } catch (_) { /* try next agent */ }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try { return await handle(req); } catch (e) { return json({ ok: false, error: String(e) }, 500); }
});

async function handle(req: Request): Promise<Response> {
  const auth = req.headers.get("Authorization") || "";
  const key = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, key, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ ok: false, error: "auth" }, 401);

  let body: { url?: string; id?: string; meta_only?: boolean } = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  const url = String(body.url || ""), id = String(body.id || "").replace(/[^\w-]/g, "");
  if (!/^https?:\/\//.test(url) || !id) return json({ ok: false, error: "bad request" }, 400);

  let m: { image: string; title: string; description: string; site: string; canon: string } | null = null;
  if (/tiktok\.com/.test(url)) {
    try {
      const o = await (await fetch("https://www.tiktok.com/oembed?url=" + encodeURIComponent(url))).json();
      m = { image: o.thumbnail_url || "", title: o.title || "", description: o.title || "", site: o.author_name ? "TikTok · " + o.author_name : "TikTok", canon: url };
    } catch (_) { /* fall through */ }
  }
  if (!m) m = await readPage(url);
  if (!m) return json({ ok: false, error: "no preview" });

  let embed = "";
  const canon = m.canon || "";
  if (FB_VIDEO.test(canon)) embed = /\/watch/.test(canon) ? canon : canon.split("?")[0];
  const title = GENERIC.test(m.title) ? "" : m.title.replace(/\s*\|\s*Facebook$/i, "");
  const out: Record<string, unknown> = { ok: false, embed, title, description: m.description, site: m.site };

  if (!body.meta_only && m.image) {
    try {
      const img = await fetch(ent(m.image), { headers: { "User-Agent": UAS[0] } });
      const ct = img.headers.get("content-type") || "image/jpeg";
      if (img.ok && ct.startsWith("image/")) {
        const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
        const path = `${user.id}/og-${id}.${ext}`;
        const bytes = new Uint8Array(await img.arrayBuffer());
        if (bytes.length > 0 && bytes.length < 8_000_000) {
          const up = await sb.storage.from("images").upload(path, bytes, { contentType: ct, upsert: true });
          if (!up.error) { out.ok = true; out.path = path; }
        }
      }
    } catch (_) { /* image is optional */ }
  }
  const patch: Record<string, unknown> = {};
  if (out.path) patch.image_path = out.path;
  if (embed) patch.embed_url = embed;
  if (Object.keys(patch).length) await sb.from("items").update(patch).eq("id", id);
  return json(out);
}
