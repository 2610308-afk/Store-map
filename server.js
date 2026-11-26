// Node.js 18+ 필요 (내장 fetch 사용, 외부 패키지 없음)
const http = require('http');
const fs = require('fs');
const path = require('path');

// .env 읽기
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#')) process.env[m[1]] ??= m[2];
  }
} catch {}

const KEY = process.env.DATA_GO_KR_KEY;
const PORT = Number(process.env.PORT) || 3000;
const API = 'https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInRadius';
const PAGE = 1000;      // API 1회 최대 건수
const MAX_PAGES = 5;    // 한 번 조회에 최대 5,000건까지

if (!KEY || KEY.includes('여기에')) {
  console.error('⚠  .env 파일에 DATA_GO_KR_KEY 를 설정해 주세요.');
}

const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
};

// 주소 → 좌표 (OpenStreetMap Nominatim, 키 불필요)
async function geocode(q) {
  const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=kr&accept-language=ko&q=' + encodeURIComponent(q);
  const r = await fetch(url, { headers: { 'User-Agent': 'local-store-map/1.0 (personal use)' } });
  if (!r.ok) throw new Error('주소 검색 서버 오류 ' + r.status);
  const list = await r.json();
  return list.map(i => ({ name: i.display_name, lat: +i.lat, lng: +i.lon }));
}

// 반경 내 상가 조회 (인증키는 여기서만 사용)
async function stores(lat, lng, radius) {
  const items = [];
  let total = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams({
      serviceKey: KEY, radius: String(radius), cx: String(lng), cy: String(lat),
      pageNo: String(page), numOfRows: String(PAGE), type: 'json',
    });
    const r = await fetch(API + '?' + qs);
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('API 응답을 해석하지 못했습니다: ' + text.slice(0, 120)); }
    const code = data?.header?.resultCode;
    if (code && code !== '00') throw new Error(`API 오류 ${code}: ${data.header.resultMsg}`);
    const body = data.body || {};
    total = Number(body.totalCount) || 0;
    const part = Array.isArray(body.items) ? body.items : [];
    for (const s of part) {
      items.push({
        name: s.bizesNm, lcls: s.indsLclsNm, mcls: s.indsMclsNm, scls: s.indsSclsNm,
        addr: s.rdnmAdr || s.lnoAdr, lat: +s.lat, lng: +s.lon,
      });
    }
    if (items.length >= total || part.length < PAGE) break;
  }
  return { total, items, truncated: items.length < total };
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  try {
    if (u.pathname === '/api/geocode') {
      const q = (u.searchParams.get('q') || '').trim();
      if (!q) return json(res, 400, { error: '주소를 입력해 주세요.' });
      return json(res, 200, await geocode(q));
    }
    if (u.pathname === '/api/stores') {
      if (!KEY) return json(res, 500, { error: '서버에 인증키가 설정되지 않았습니다. .env 를 확인해 주세요.' });
      const lat = Number(u.searchParams.get('lat'));
      const lng = Number(u.searchParams.get('lng'));
      const radius = Math.min(2000, Math.max(50, Number(u.searchParams.get('radius')) || 500));
      if (!isFinite(lat) || !isFinite(lng)) return json(res, 400, { error: '좌표가 올바르지 않습니다.' });
      return json(res, 200, await stores(lat, lng, radius));
    }
    // 정적 파일 (public/ 폴더만)
    const file = path.join(__dirname, 'public', u.pathname === '/' ? 'index.html' : u.pathname);
    if (!file.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  } catch (e) {
    json(res, 502, { error: e.message });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT} 에서 실행 중`));
