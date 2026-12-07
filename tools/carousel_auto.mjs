// FitPlus carousel autopilot: pick next plan item -> render 7 JPEG slides -> publish via Composio.
//
// Usage (repo root):
//   node tools/carousel_auto.mjs render [--n 57] [--force]   # pick + render previews, sets state.pending
//   node tools/carousel_auto.mjs publish                      # publish state.pending (only if state.enabled)
//   node tools/carousel_auto.mjs check                        # read-only Composio/Instagram connection test
//
// Never prints COMPOSIO_API_KEY. Publishing only happens when carousel/state.json has "enabled": true.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_RAW = 'https://raw.githubusercontent.com/Farinazbl/fitplus-seo-queue/main';
const STATE_PATH = 'carousel/state.json';
const PLAN_PATH = 'plan/plan.json';
const MCP_URL = 'https://connect.composio.dev/mcp';
const LIB_TOPICS = ['workout', 'home-workout', 'cardio', 'recovery', 'fat-loss']; // library fallback: workout items only
const CHIP = { r: 'رسپی سالم', m: 'تمرین', f: 'تغذیه' };

const readJson = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d);
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };
const loadState = () => ({
  enabled: false, skip_before: '2026-12-06T20:00:00+03:30', max_late_hours: 36, published: {}, skipped: [], pending: null,
  ...readJson(STATE_PATH, {}),
});
const due = (it) => new Date(`${it.date}T${it.time}:00+03:30`);
const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- backgrounds ----------
function customBgs(n) {
  const dir = `carousel/bg/${n}`;
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort().map((f) => path.join(dir, f));
}
function libraryBgs(n) {
  const idx = readJson('photos/index.json', []);
  const approved = new Set(readJson('photos/approved.json', []));
  const pool = idx.filter((p) => approved.has(p.file) && LIB_TOPICS.includes(p.topic) && fs.existsSync(p.file)).map((p) => p.file);
  if (!pool.length) return [];
  return Array.from({ length: 7 }, (_, i) => pool[(n * 7 + i) % pool.length]);
}
function backgroundsFor(it) {
  const c = customBgs(it.n);
  if (c.length) return c;
  if (it.cat === 'm' && process.env.ALLOW_LIBRARY === '1') return libraryBgs(it.n);
  return []; // recipe / nutrition items need topic-matched images in carousel/bg/<n>/
}

// ---------- item selection ----------
function pickItem(plan, st, forcedN) {
  if (forcedN) return plan.find((x) => x.n === forcedN);
  const now = Date.now();
  const skipBefore = new Date(st.skip_before).getTime();
  const c = plan
    .filter((x) => !x.removed && !st.published[x.n] && !st.skipped.includes(x.n))
    .filter((x) => due(x).getTime() >= skipBefore)
    .filter((x) => due(x).getTime() <= now + 15 * 60e3)
    .filter((x) => now - due(x).getTime() <= st.max_late_hours * 3600e3)
    .sort((a, b) => due(a) - due(b));
  const waiting = c.filter((x) => !backgroundsFor(x).length).map((x) => x.n);
  if (waiting.length) console.log(`items waiting for background images (put files in carousel/bg/<n>/): ${waiting.join(', ')}`);
  return c.find((x) => backgroundsFor(x).length);
}

// ---------- rendering ----------
function splitTitle(t) {
  if (t.includes('|')) { const [a, b] = t.split('|'); return [a.trim(), b.trim()]; }
  if (t.includes('؛')) { const [a, b] = t.split('؛'); return [a.trim(), b.trim()]; }
  const w = t.trim().split(/\s+/);
  if (w.length < 2) return [t, ''];
  if (w.length === 2) return [w[0], w[1]];
  return [w.slice(0, -1).join(' '), w[w.length - 1]];
}
const url = (p) => pathToFileURL(path.resolve(p)).href;

function cssBlock() {
  return `
@font-face{font-family:'YB';font-weight:700;src:url('${url('tools/fonts/YB-Bold.ttf')}')}
@font-face{font-family:'YB';font-weight:900;src:url('${url('tools/fonts/YB-Heavy.ttf')}')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:'YB','Segoe UI Emoji','Noto Color Emoji',sans-serif;font-weight:700;direction:rtl;color:#fff;position:relative;background:#0b0b1c}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.shadetop{position:absolute;left:0;right:0;top:0;height:300px;background:linear-gradient(180deg,rgba(0,0,0,.6),rgba(0,0,0,0))}
.top{position:absolute;top:34px;left:40px;right:40px;height:72px;display:flex;align-items:center;justify-content:space-between;direction:ltr}
.chip{height:72px;padding:0 36px;display:flex;align-items:center;border-radius:36px;font-size:30px;background:rgba(40,40,50,.55);border:1.5px solid rgba(255,255,255,.35);backdrop-filter:blur(14px)}
.brand{display:flex;align-items:center;gap:16px;font-size:30px;font-weight:900}
.brand img{height:42px}
.card{position:absolute;left:44px;right:44px;border-radius:56px;background:rgba(14,14,34,.8);border:1.5px solid rgba(255,255,255,.2);backdrop-filter:blur(20px);padding:0 60px}
.bar{width:84px;height:8px;border-radius:4px;background:#C8F03C;margin-top:58px}
.h{font-weight:900;color:#C8F03C;line-height:1.3}
.t{font-weight:900;line-height:1.3}
.lime{color:#C8F03C}
.p{line-height:1.7}
.btn{position:absolute;left:44px;right:44px;top:1210px;height:92px;border-radius:30px;background:rgba(10,10,30,.6);border:1.5px solid rgba(255,255,255,.28);display:flex;align-items:center;justify-content:center;font-size:32px}
`;
}

function coverHtml(it, bg) {
  const [a, b] = splitTitle(it.title);
  const tl = Math.max(a.length, b.length);
  const tfs = tl > 24 ? 84 : tl > 18 ? 96 : tl > 13 ? 108 : 120;
  return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>${cssBlock()}
.ov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,0) 26%,rgba(18,12,94,.55) 42%,rgba(18,12,94,.94) 54%,#120c5e 66%)}
.acc{position:absolute;right:56px;top:664px;width:84px;height:8px;border-radius:4px;background:#C8F03C}
.title{position:absolute;right:56px;left:56px;top:690px;font-size:108px;font-weight:900;line-height:1.2;text-align:right}
.sub{position:absolute;right:56px;left:56px;top:1010px;font-size:44px;text-align:right}
.band{position:absolute;left:0;right:0;bottom:0;height:190px;background:#1a35c9}
.band img{position:absolute;left:56px;top:62px;height:62px}
.band .l1{position:absolute;right:56px;top:52px;font-size:34px}
.band .l2{position:absolute;right:56px;top:104px;font-size:28px;opacity:.82}
.chipc{position:absolute;right:40px;top:34px}
</style><body><div class="bg" style="background-image:url('${url(bg)}')"></div><div class="shadetop"></div><div class="ov"></div>
<div class="chip chipc">${esc(CHIP[it.cat] || 'فیت‌پلاس')}</div>
<div class="acc"></div>
<div class="title" style="font-size:${tfs}px"><div>${esc(a)}</div>${b ? `<div class="lime">${esc(b)}</div>` : ''}</div>
<div class="sub">ورق بزن؛ همه‌ی نکته‌ها را ببین 👉</div>
<div class="band"><img src="${url('tools/logo-white.png')}"><div class="l1">فیت‌پلاس، برنامه ورزشی اختصاصی</div><div class="l2">دانلود از لینک بایو</div></div>
</body></html>`;
}

function contentHtml(it, bg, idx, total, head, body) {
  return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>${cssBlock()}
.card{top:808px;height:372px}
.h{font-size:68px;margin-top:38px}
.p{font-size:40px;margin-top:22px}
.cnt{height:72px;padding:0 34px;display:flex;align-items:center;border-radius:36px;font-size:30px;background:rgba(40,40,50,.55);border:1.5px solid rgba(255,255,255,.35);backdrop-filter:blur(14px)}
</style><body><div class="bg" style="background-image:url('${url(bg)}')"></div><div class="shadetop"></div>
<div class="top"><div class="brand"><img src="${url('tools/logo-white.png')}"><span>فیت‌پلاس</span></div><div class="chip">${esc(CHIP[it.cat] || 'فیت‌پلاس')}</div><div class="cnt">${fa(idx)}/${fa(total)}</div></div>
<div class="card"><div class="bar"></div><div class="h">${esc(head)}</div><div class="p">${esc(body)}</div></div>
<div class="btn">دانلود از لینک بایو</div>
</body></html>`;
}

function ctaHtml(it, bg, idx, total) {
  return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>${cssBlock()}
.card{top:628px;height:552px}
.t{font-size:74px;margin-top:40px}
.p{font-size:38px;margin-top:26px}
.cnt{height:72px;padding:0 34px;display:flex;align-items:center;border-radius:36px;font-size:30px;background:rgba(40,40,50,.55);border:1.5px solid rgba(255,255,255,.35);backdrop-filter:blur(14px)}
</style><body><div class="bg" style="background-image:url('${url(bg)}')"></div><div class="shadetop"></div>
<div class="top"><div class="brand"><img src="${url('tools/logo-white.png')}"><span>فیت‌پلاس</span></div><div class="chip">${esc(CHIP[it.cat] || 'فیت‌پلاس')}</div><div class="cnt">${fa(idx)}/${fa(total)}</div></div>
<div class="card"><div class="bar"></div><div class="t">برنامه‌ی مخصوص<br>خودت را <span class="lime">خودکار بگیر</span></div><div class="p">برنامه‌ی تمرین و غذایی اختصاصی تو اپ فیت‌پلاس؛ دانلود از لینک بایو 📲</div></div>
<div class="btn">برنامه‌ی اختصاصی 👉 لینک بایو</div>
</body></html>`;
}

async function renderItem(it) {
  const { chromium } = await import('playwright');
  const bgs = backgroundsFor(it);
  if (!bgs.length) throw new Error(`no backgrounds for item ${it.n}`);
  const slides = it.slides; // [[head, body] x5]
  const total = slides.length + 2;
  const pages = [coverHtml(it, bgs[0])];
  slides.forEach((s, i) => pages.push(contentHtml(it, bgs[(i + 1) % bgs.length], i + 2, total, s[0], s[1])));
  pages.push(ctaHtml(it, bgs[(total - 1) % bgs.length], total, total));
  const outDir = `carousel/plan/${it.n}`;
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = path.resolve('carousel/.tmp'); fs.mkdirSync(tmp, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  for (let i = 0; i < pages.length; i++) {
    const f = path.join(tmp, `s${i + 1}.html`);
    fs.writeFileSync(f, pages[i]);
    await page.goto(pathToFileURL(f).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${outDir}/slide-${i + 1}.jpg`, type: 'jpeg', quality: 90 });
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  return pages.length;
}

// ---------- Composio MCP ----------
function mcpClient(key) {
  let sid = null; let id = 0;
  const post = async (body) => {
    const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-consumer-api-key': key };
    if (sid) headers['mcp-session-id'] = sid;
    const r = await fetch(MCP_URL, { method: 'POST', headers, body: JSON.stringify(body) });
    const s = r.headers.get('mcp-session-id'); if (s) sid = s;
    const text = await r.text();
    if (!r.ok) throw new Error(`MCP HTTP ${r.status}: ${text.slice(0, 300)}`);
    if (!text.trim()) return null;
    if ((r.headers.get('content-type') || '').includes('text/event-stream')) {
      const msgs = text.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5).trim()));
      return msgs[msgs.length - 1] || null;
    }
    return JSON.parse(text);
  };
  return {
    async init() {
      const r = await post({ jsonrpc: '2.0', id: ++id, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'fitplus-carousel-bot', version: '1.0' } } });
      if (r?.error) throw new Error(`MCP init: ${JSON.stringify(r.error).slice(0, 300)}`);
      await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
    },
    async exec(slug, args) {
      const r = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'COMPOSIO_MULTI_EXECUTE_TOOL', arguments: { tools: [{ tool_slug: slug, arguments: args }], sync_response_to_workbench: false, thought: 'FitPlus scheduled carousel', current_step: slug } } });
      if (r?.error) throw new Error(`MCP call ${slug}: ${JSON.stringify(r.error).slice(0, 300)}`);
      const txt = r?.result?.content?.[0]?.text;
      const o = JSON.parse(txt);
      const res = o?.data?.results?.[0];
      if (!o.successful || !res?.response?.successful) throw new Error(`${slug} failed: ${String(txt).slice(0, 400)}`);
      return res.response.data;
    },
  };
}
const need = (k) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set`); return v; };

async function waitPublic(urls) {
  for (const u of urls) {
    let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const r = await fetch(u, { method: 'HEAD' }).catch(() => null);
      ok = !!r && r.ok && (r.headers.get('content-type') || '').startsWith('image/');
      if (!ok) await new Promise((res) => setTimeout(res, 10000));
    }
    if (!ok) throw new Error(`image not public yet: ${u}`);
  }
}

// ---------- commands ----------
const args = process.argv.slice(2);
const cmd = args[0];
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };

if (cmd === 'render') {
  const plan = readJson(PLAN_PATH, []);
  const st = loadState();
  const forced = flag('--n') ? Number(flag('--n')) : null;
  const it = pickItem(plan, st, forced);
  if (!it) { console.log('nothing due / ready'); st.pending = null; writeJson(STATE_PATH, st); process.exit(0); }
  console.log(`selected item ${it.n}: ${it.title} (${it.date} ${it.time} Tehran)`);
  const n = await renderItem(it);
  st.pending = it.n; st.last_render = new Date().toISOString();
  writeJson(STATE_PATH, st);
  console.log(`rendered ${n} slides -> carousel/plan/${it.n}/`);
} else if (cmd === 'publish') {
  const st = loadState();
  if (!st.pending) { console.log('no pending item'); process.exit(0); }
  if (!st.enabled) { console.log(`autopost is OFF (state.enabled=false): item ${st.pending} rendered as preview only`); process.exit(0); }
  const plan = readJson(PLAN_PATH, []);
  const it = plan.find((x) => x.n === st.pending);
  if (!it || st.published[it.n]) { console.log('already published / unknown'); process.exit(0); }
  const urls = Array.from({ length: it.slides.length + 2 }, (_, i) => `${REPO_RAW}/carousel/plan/${it.n}/slide-${i + 1}.jpg`);
  await waitPublic(urls);
  const c = mcpClient(need('COMPOSIO_API_KEY')); await c.init();
  const made = await c.exec('INSTAGRAM_CREATE_CAROUSEL_CONTAINER', { ig_user_id: 'me', caption: it.caption, child_image_urls: urls });
  const creation = made?.id || made?.data?.id;
  if (!creation) throw new Error(`no creation id: ${JSON.stringify(made).slice(0, 300)}`);
  const pub = await c.exec('INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH', { ig_user_id: 'me', creation_id: creation, max_wait_seconds: 300 });
  const mediaId = pub?.id || pub?.data?.id;
  st.published[it.n] = { ig_media_id: mediaId || null, at: new Date().toISOString() };
  st.pending = null;
  writeJson(STATE_PATH, st);
  console.log(`published item ${it.n} -> media ${mediaId}`);
} else if (cmd === 'check') {
  const c = mcpClient(need('COMPOSIO_API_KEY')); await c.init();
  const info = await c.exec('INSTAGRAM_GET_USER_INFO', { ig_user_id: 'me' });
  const lim = await c.exec('INSTAGRAM_GET_IG_USER_CONTENT_PUBLISHING_LIMIT', { ig_user_id: 'me' });
  writeJson('carousel/check.json', { ok: true, at: new Date().toISOString(), username: info?.username || info?.data?.username || null, quota: lim });
  console.log('composio+instagram check OK');
} else {
  console.error('usage: render [--n N] | publish | check');
  process.exit(2);
}
