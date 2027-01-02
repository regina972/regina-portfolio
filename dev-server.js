const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const ask = require('./api/ask');

const root = __dirname;
const port = Number(process.env.PORT || 8765);
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4', '.svg': 'image/svg+xml', '.pdf': 'application/pdf'
};

http.createServer(async (req, res) => {
  if (req.url.split('?')[0] === '/api/ask') {
    res.status = code => { res.statusCode = code; return res; };
    res.json = data => res.end(JSON.stringify(data));
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) { res.statusCode = 413; res.end('{}'); return; }
    }
    try { req.body = JSON.parse(raw || '{}'); }
    catch (_) { res.statusCode = 400; res.end(JSON.stringify({ error: '问题格式有误。' })); return; }
    return ask(req, res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; res.end(); return; }
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch (_) { res.statusCode = 400; res.end(); return; }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep)) { res.statusCode = 403; res.end(); return; }
  let stat;
  try { stat = await fs.promises.stat(file); }
  catch (_) { res.statusCode = 404; res.end(); return; }
  if (!stat.isFile()) { res.statusCode = 404; res.end(); return; }
  res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  let start = 0;
  let end = stat.size - 1;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : end;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= stat.size) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${stat.size}`);
      res.end();
      return;
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
  }
  res.setHeader('Content-Length', end - start + 1);
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file, { start, end }).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`本地预览：http://127.0.0.1:${port}/index.html`);
  if (!process.env.OPENAI_API_KEY) console.log('人物对话需设置 OPENAI_API_KEY 环境变量。');
});
