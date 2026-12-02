// POST /api/request — 3Dモデル化の申し込みを受け取り、非公開の Vercel Blob に1件1ファイルで保存する。
// 申し込みは Vercel ダッシュボード > Storage > minpaku-lab-requests の requests/ で見られる。
import { put } from '@vercel/blob';

const LIMITS = { company: 120, name: 80, email: 200, urls: 4000, note: 3000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 20000) { reject(new Error('too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)); };
  if (req.method !== 'POST') return send(405, { ok: false, error: 'method' });
  let data;
  try {
    const raw = typeof req.body === 'object' && req.body ? JSON.stringify(req.body) : await readBody(req);
    data = JSON.parse(raw || '{}');
  } catch { return send(400, { ok: false, error: 'bad_request' }); }

  // honeypot: 人には見えない欄。埋まっていたら成功を装って捨てる
  if (data.website) return send(200, { ok: true });
  // 開いてから3秒未満の送信はボットとみなす
  if (typeof data.t === 'number' && Date.now() - data.t < 3000) return send(200, { ok: true });

  const clean = {};
  for (const [k, max] of Object.entries(LIMITS)) clean[k] = String(data[k] ?? '').trim().slice(0, max);
  const missing = ['company', 'name', 'email', 'urls'].filter(k => !clean[k]);
  if (missing.length) return send(422, { ok: false, error: 'missing', fields: missing });
  if (!EMAIL.test(clean.email)) return send(422, { ok: false, error: 'email' });
  if (!/https?:\/\//.test(clean.urls)) return send(422, { ok: false, error: 'urls' });

  const now = new Date();
  const record = {
    receivedAt: now.toISOString(),
    ...clean,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
    referer: String(req.headers['referer'] || '').slice(0, 300),
  };
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  try {
    await put(`requests/${stamp}.json`, JSON.stringify(record, null, 2), {
      access: 'private', contentType: 'application/json', addRandomSuffix: true,
    });
  } catch (e) {
    console.error('blob put failed', e);
    return send(500, { ok: false, error: 'store' });
  }
  return send(200, { ok: true });
}
