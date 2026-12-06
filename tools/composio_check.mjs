// Read-only connection test. Writes carousel/check.json with the outcome (never the key).
import fs from 'node:fs';

const key = process.env.COMPOSIO_API_KEY || '';
const out = { at: new Date().toISOString(), key_present: !!key, key_length: key.length };
const URL_ = 'https://connect.composio.dev/mcp';
let sid = null; let id = 0;

async function post(body) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-consumer-api-key': key };
  if (sid) headers['mcp-session-id'] = sid;
  const r = await fetch(URL_, { method: 'POST', headers, body: JSON.stringify(body) });
  const s = r.headers.get('mcp-session-id'); if (s) sid = s;
  const text = await r.text();
  const ct = r.headers.get('content-type') || '';
  if (!r.ok) throw new Error(`HTTP ${r.status} ${ct}: ${text.slice(0, 400)}`);
  if (!text.trim()) return null;
  if (ct.includes('text/event-stream')) {
    const msgs = text.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5).trim()));
    return msgs[msgs.length - 1] || null;
  }
  return JSON.parse(text);
}

try {
  const init = await post({ jsonrpc: '2.0', id: ++id, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'fitplus-carousel-bot', version: '1.0' } } });
  out.init = init?.error ? { error: init.error } : 'ok';
  await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
  const tools = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/list', params: {} });
  out.tools = (tools?.result?.tools || []).map((t) => t.name);
  const r = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'COMPOSIO_MULTI_EXECUTE_TOOL', arguments: { tools: [{ tool_slug: 'INSTAGRAM_GET_USER_INFO', arguments: { ig_user_id: 'me' } }], sync_response_to_workbench: false, thought: 'connection check', current_step: 'CHECK' } } });
  const txt = r?.result?.content?.[0]?.text || JSON.stringify(r).slice(0, 600);
  out.call = String(txt).slice(0, 800);
  out.ok = !r?.error && /"successful"\s*:\s*true/.test(String(txt));
} catch (e) {
  out.ok = false;
  out.error = String(e.message || e).slice(0, 800);
}
fs.mkdirSync('carousel', { recursive: true });
fs.writeFileSync('carousel/check.json', JSON.stringify(out, null, 2) + '\n');
console.log(out.ok ? 'check OK' : 'check FAILED (see carousel/check.json)');
