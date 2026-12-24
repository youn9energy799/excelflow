// Lay ty gia USD chuyen khoan cua Techcombank, ghi vao tygia.json. Chay tu dong boi .github/workflows/tygia.yml
import { readFile, writeFile } from 'node:fs/promises';
const FILE = 'tygia.json', URL_ = 'https://techcombank.com/content/techcombank/web/vn/vi/cong-cu-tien-ich/ty-gia/_jcr_content.exchange-rates.';
const now = new Date(Date.now() + 7 * 3600e3), today = now.toISOString().slice(0, 10), hour = now.getUTCHours();
const data = JSON.parse(await readFile(FILE, 'utf8')), days = data.days; let changed = 0, failed = 0;
for (let k = 9; k >= 0; k--) {
  const d = new Date(Date.parse(today + 'T00:00:00Z') - k * 864e5).toISOString().slice(0, 10), old = days[d];
  if (old === null || (Array.isArray(old) && old[3] === 1)) continue; // da chot thi khong dung toi nua
  try {
    const r = await fetch(URL_ + d + '.integration.json', { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const e = (await r.json()).exchangeRate; if (!e || !Array.isArray(e.data) || !Array.isArray(e.updatedTimes)) throw new Error('sai dinh dang');
    const x = e.data.find(z => z && z.label === 'USD (50,100)' && z.targetCurrency === 'VND'); let v;
    if (!x) { if (d === today) continue; v = null; } // ngay da qua ma khong co bang = ngay nghi
    else {
      const buy = Number(x.bidRateCK), sell = Number(x.askRate);
      if (String(x.inputDate).slice(0, 10) !== d) throw new Error('sai ngay ' + x.inputDate);
      if (!(buy > 10000 && sell >= buy && sell < buy * 1.1)) throw new Error('so la: ' + buy + '/' + sell);
      v = [buy, sell, String(e.updatedTimes[0] || '').slice(0, 5), d < today ? 1 : 0];
    }
    if (JSON.stringify(v) !== JSON.stringify(old)) { days[d] = v; changed++; console.log(d, JSON.stringify(v)); }
  } catch (err) { failed++; console.log(d, 'LOI', err.message); }
}
if (changed) {
  const keys = Object.keys(days).sort();
  await writeFile(FILE, '{\n"bank":' + JSON.stringify(data.bank) + ',\n"note":' + JSON.stringify(data.note) + ',\n"captured":"' + now.toISOString().slice(0, 19) + '+07:00",\n"days":{\n' + keys.map(k => JSON.stringify(k) + ':' + JSON.stringify(days[k])).join(',\n') + '\n}\n}\n');
}
console.log('doi', changed, 'loi', failed, 'gio VN', hour); if (failed) process.exitCode = changed ? 0 : 1;
