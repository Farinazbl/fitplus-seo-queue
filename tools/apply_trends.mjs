// Trend-report captions: 4-5 hashtags (1 big, 2 medium, brand), comment-the-number CTA, no "رایگان", no bare "#رژیم".
// Usage: node tools/apply_trends.mjs preview  -> writes plan/captions_preview.json (plan.json untouched)
//        node tools/apply_trends.mjs apply    -> writes into plan.json (unpublished items only, idempotent)
import fs from 'node:fs';
const mode = process.argv[2] || 'preview';
const plan = JSON.parse(fs.readFileSync('plan/plan.json', 'utf8'));
const state = JSON.parse(fs.readFileSync('carousel/state.json', 'utf8'));
const done = new Set(Object.keys(state.published || {}).map(Number));
const TAGS = {
  f: '#رژیم_غذایی #رژیم_سالم #رژیم_غذایی_سالم #ورزش_در_خانه_با_فیت_پلاس #fitplus',
  r: '#رژیم_غذایی #رژیم_سالم #رژیم_کالری_شماری #ورزش_در_خانه_با_فیت_پلاس #fitplus',
  m: '#ورزش_در_خانه #تناسب_اندام_زندگی_سالم #رژیم_ورزشی #ورزش_در_خانه_با_فیت_پلاس #fitplus',
};
const out = {};
for (const it of plan) {
  if (it.n < 65 || done.has(it.n)) continue;
  const base = it.orig_caption_trend ?? it.caption;
  let c = base.replace(/\n#[^\n]*$/, '\n' + (TAGS[it.cat] || TAGS.m));
  c = c.replace(/؟\n\nسیو کن 🔖/, '؟ جوابت رو کامنت کن 👇\n\nسیو کن 🔖');
  out[it.n] = { title: it.title, caption: c, prev: base };
  if (mode === 'apply') { it.orig_caption_trend = base; it.caption = c; }
}
if (mode === 'apply') fs.writeFileSync('plan/plan.json', JSON.stringify(plan, null, 2) + '\n');
else fs.writeFileSync('plan/captions_preview.json', JSON.stringify(out, null, 2));
console.log(mode, Object.keys(out).length);
