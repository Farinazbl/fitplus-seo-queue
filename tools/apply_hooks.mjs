// Applies plan/hooks.json to plan/plan.json (idempotent): replaces the cover title and the caption's first paragraph
// with a high-retention hook. Originals are kept in orig_title / orig_caption.
import fs from 'node:fs';

const PLAN = 'plan/plan.json';
const HOOKS = 'plan/hooks.json';
if (!fs.existsSync(HOOKS)) process.exit(0);
const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const hooks = JSON.parse(fs.readFileSync(HOOKS, 'utf8'));
let changed = 0;
for (const it of plan) {
  const h = hooks[String(it.n)];
  if (!h) continue;
  it.orig_title ??= it.title;
  it.orig_caption ??= it.caption;
  const rest = it.orig_caption.split('\n\n').slice(1).join('\n\n');
  const title = h.hook || it.title;
  const caption = h.cap ? (rest ? `${h.cap}\n\n${rest}` : h.cap) : it.caption;
  if (it.title !== title || it.caption !== caption) { it.title = title; it.caption = caption; changed++; }
}
if (changed) fs.writeFileSync(PLAN, JSON.stringify(plan, null, 2) + '\n');
console.log(`hooks applied to ${changed} items`);
