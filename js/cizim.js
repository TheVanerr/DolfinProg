/* SVG çizimi: şema ve eğri grafiği. Kullanıcı yazısı yalnız textContent ile girer. */

const NS = 'http://www.w3.org/2000/svg';
export function s(etiket, ozellik = {}, ...cocuk) {
  const e = document.createElementNS(NS, etiket);
  for (const [a, v] of Object.entries(ozellik)) if (v !== undefined && v !== null && v !== false) e.setAttribute(a, v);
  e.append(...cocuk.flat().filter((c) => c !== null && c !== undefined && c !== false).map((c) => (typeof c === 'number' ? String(c) : c)));
  return e;
}

/** Eksen için yuvarlak adım */
export function adimlar(en, sayi = 5) {
  if (!(en > 0)) return [0, 1];
  const ham = en / sayi;
  const us = 10 ** Math.floor(Math.log10(ham));
  const adim = [1, 2, 2.5, 5, 10].find((k) => k * us >= ham) * us;
  return Array.from({ length: Math.ceil(en / adim - 1e-9) + 1 }, (_, i) => Number((i * adim).toPrecision(12)));
}

/** Eğri grafiği. seriler: [{ ad, sinif, noktalar: [[x, y]] }] · nokta: { x, y, ad } · yaz: (x) → imlecin yanında görünecek yazı.
    Genişlik kutununki kadardır: telefonda yazılar küçülmez */
export function grafik(kutu, { seriler, nokta, xAd, yAd, enX, enY, etiket, yaz }) {
  const en = Math.max(280, Math.round(kutu.clientWidth || 560));
  const boy = 290;
  const [sol, sag, ust, alt] = [46, 14, 30, 44];
  const xl = adimlar(enX, en < 420 ? 4 : 6);
  const yl = adimlar(enY, 5);
  const X = (v) => sol + (v / xl.at(-1)) * (en - sol - sag);
  const Y = (v) => boy - alt - (v / yl.at(-1)) * (boy - ust - alt);
  const f = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  const yol = (l) => l.filter(([, y]) => y <= yl.at(-1) && y >= 0).map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
  const imlec = s('line', { class: 'g-imlec', y1: ust, y2: boy - alt, visibility: 'hidden' });
  const svg = s('svg', { viewBox: `0 0 ${en} ${boy}`, width: en, height: boy, role: 'img', 'aria-label': etiket, class: 'grafik' },
    yl.map((v) => [s('line', { class: 'g-cizgi', x1: sol, x2: en - sag, y1: Y(v), y2: Y(v) }), s('text', { x: sol - 7, y: Y(v) + 4, 'text-anchor': 'end' }, f(v))]).flat(),
    xl.map((v) => s('text', { x: X(v), y: boy - alt + 17, 'text-anchor': 'middle' }, f(v))),
    s('text', { class: 'g-ad', x: 2, y: 14 }, yAd), s('text', { class: 'g-ad', x: en - sag, y: boy - 6, 'text-anchor': 'end' }, xAd),
    seriler.map((r) => s('path', { class: `g-seri ${r.sinif}`, d: yol(r.noktalar) })), imlec,
    nokta && s('circle', { class: 'g-nokta', cx: X(nokta.x), cy: Y(nokta.y), r: 6.5 }));
  const ipucu = document.createElement('p');
  ipucu.className = 'g-ipucu';
  const sil = () => { imlec.setAttribute('visibility', 'hidden'); ipucu.textContent = nokta ? yaz(nokta.x) : ''; };
  svg.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const v = (((e.clientX - r.left) * en) / r.width - sol) / (en - sol - sag) * xl.at(-1);
    if (v < 0 || v > xl.at(-1)) { sil(); return; }
    imlec.setAttribute('x1', X(v)); imlec.setAttribute('x2', X(v)); imlec.setAttribute('visibility', 'visible');
    ipucu.textContent = yaz(v);
  });
  svg.addEventListener('pointerleave', sil);
  sil();
  const lejant = document.createElement('div');
  lejant.className = 'g-lejant';
  for (const r of seriler) { const e = document.createElement('span'); e.className = r.sinif; e.textContent = r.ad; lejant.append(e); }
  if (nokta) { const e = document.createElement('span'); e.className = 'nokta'; e.textContent = nokta.ad || 'Çalışma noktası'; lejant.append(e); }
  kutu.replaceChildren(lejant, svg, ipucu);
}
