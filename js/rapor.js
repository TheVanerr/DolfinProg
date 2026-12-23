/* Hesap raporunun PDF düzeni. Bölüm türleri:
   { tur: 'ozet', degerler: [{ ad, deger, birim }], alt, renk: [yazı, zemin] } · { tur: 'bilgi', baslik, satirlar: [[ad, değer]] } (iki sütun) ·
   { tur: 'tablo', baslik, basliklar: [yazı], satirlar: [[yazı]], kalin: satır no } · { tur: 'grafik', baslik, seriler: [{ ad, renk, kesik, noktalar }], nokta: { x, y, ad }, xAd, yAd, enX, enY } ·
   { tur: 'uyari', baslik, liste: [{ ne: 'hata' | 'uyari' | 'bilgi', yazi }] } · { tur: 'not', baslik, satirlar: [yazı], koyu } ·
   { tur: 'foto', baslik, resimler: [{ veri: JPEG, en, boy }], yazilar: [yazı] } (sırada iki tane; aynı nesne her dilde bir kez gömülür) */

import { adimlar } from './cizim.js';
import { DILLER, sayici, secici } from './dil.js';
import { pdfYap, yaziTipi } from './pdf.js';

const KIRMIZI = '#b80000';
const GRI = '#5f6672';
const CIZGI = '#dcdfe5';
const SOL = 42;

/** @param sayfalar [{ dil, baslik, proje, not, bolumler, tarih (yazı), altlik }] her dil yeni sayfadan başlar · kaynak { normal, kalin: TTF baytları, logo } */
export async function raporYaz(sayfalar, { normal, kalin, logo }, tarih = new Date()) {
  const ilk = sayfalar[0];
  const fotoAd = new Map(); // resim → PDF'teki adı
  for (const s of sayfalar) for (const b of s.bolumler) for (const x of b.resimler || []) if (!fotoAd.has(x)) fotoAd.set(x, `Foto${fotoAd.size + 1}`);
  const p = pdfYap({ tipler: { normal: yaziTipi(normal), kalin: yaziTipi(kalin) }, resimler: { ...(logo && { Logo: logo }), ...Object.fromEntries([...fotoAd].map(([x, ad]) => [ad, x])) }, baslik: [ilk.baslik, ilk.proje].filter(Boolean).join(' - '), dil: ilk.dil });
  const SAG = p.EN - SOL;
  const EN = SAG - SOL;
  const ALT = p.BOY - 54;
  let y = 0;
  let r = null;
  const ait = []; // sayfa → { rapor, sıra }
  const yeniSayfa = () => {
    p.sayfa();
    ait.push(r);
    p.kutu(0, 0, p.EN, 5, KIRMIZI);
    if (logo) p.resim('Logo', SAG - 92, 22, 92, 92 * logo.boy / logo.en);
    y = 44;
  };
  const yer = (boy) => { if (y + boy > ALT) { yeniSayfa(); y += 26; } };
  const altBaslik = (yazi, boy = 40) => { yer(boy + 24); y += 17; p.metin(SOL, y, yazi, { boy: 12, kalin: true }); y += 8; };
  const sayi = (v) => sayici(r.dil)(v, 2, true);

  const ciz = {
    ozet({ degerler, alt, renk: [ana, zemin] = [KIRMIZI, '#fff1f1'] }) {
      const en = EN / degerler.length;
      const adlar = degerler.map((d) => p.bol(d.ad, en - 26, 9.5));
      const n = Math.max(...adlar.map((a) => a.length));
      const altlar = alt ? p.bol(alt, EN - 28, 9.5) : [];
      const boy = 14 + n * 12 + 36 + altlar.length * 13;
      yer(boy + 6);
      p.kutu(SOL, y, EN, boy, zemin);
      p.kutu(SOL, y, 4, boy, ana);
      degerler.forEach((d, i) => {
        const x = SOL + 16 + i * en;
        adlar[i].forEach((a, k) => p.metin(x, y + 17 + k * 12, a, { boy: 9.5, renk: GRI }));
        const g = p.metin(x, y + 17 + n * 12 + 17, d.deger, { boy: i ? 20 : 26, kalin: true, renk: ana });
        p.metin(x + g + 4, y + 17 + n * 12 + 17, d.birim, { boy: 11, kalin: true, renk: ana });
      });
      altlar.forEach((a, k) => p.metin(SOL + 16, y + 14 + n * 12 + 36 + k * 13, a, { boy: 9.5 }));
      y += boy + 4;
    },
    bilgi({ baslik, satirlar }) {
      altBaslik(baslik);
      const ara = 26;
      const en = (EN - ara) / 2;
      const hazir = satirlar.map(([ad, deger]) => { const d = p.bol(deger, en * 0.62, 9, true); const g = Math.max(...d.map((m) => p.genislik(m, 9, true))); return { a: p.bol(ad, en - g - 10, 9), d }; });
      const yari = Math.ceil(hazir.length / 2);
      for (let i = 0; i < yari; i += 1) {
        const cift = [hazir[i], hazir[i + yari]].filter(Boolean);
        const boy = Math.max(...cift.map(({ a, d }) => Math.max(a.length, d.length))) * 11 + 5;
        yer(boy);
        cift.forEach(({ a, d }, k) => {
          const x = SOL + k * (en + ara);
          a.forEach((m, j) => p.metin(x, y + 11 + j * 11, m, { boy: 9, renk: GRI }));
          d.forEach((m, j) => p.metin(x + en, y + 11 + j * 11, m, { boy: 9, kalin: true, hiza: 'sag' }));
          p.yol([[x, y + boy], [x + en, y + boy]], { renk: CIZGI, kalinlik: 0.5 });
        });
        y += boy;
      }
    },
    tablo({ baslik, basliklar, satirlar, kalin }) {
      altBaslik(baslik, Math.min(500, satirlar.length * 16 + 34)); // sığıyorsa bölünmez
      const dar = Math.min(96, (EN * 0.7) / (basliklar.length - 1));
      const X = (i) => SAG - (basliklar.length - 1 - i) * dar;
      const bas = basliklar.map((b, i) => p.bol(b, i ? dar - 8 : EN - dar * (basliklar.length - 1) - 8, 8.5));
      const n = Math.max(...bas.map((b) => b.length));
      bas.forEach((b, i) => b.forEach((m, k) => p.metin(i ? X(i) : SOL, y + 11 + (n - b.length + k) * 10, m, { boy: 8.5, renk: GRI, hiza: i ? 'sag' : 'sol' })));
      y += n * 10 + 5;
      p.yol([[SOL, y], [SAG, y]], { renk: '#8b929e', kalinlik: 0.7 });
      satirlar.forEach((s, j) => {
        const hucre = s.map((m, i) => p.bol(m, i ? dar - 6 : EN - dar * (s.length - 1) - 8, 9, j === kalin));
        const boy = Math.max(...hucre.map((h) => h.length)) * 11 + 5;
        yer(boy);
        hucre.forEach((h, i) => h.forEach((m, k) => p.metin(i ? X(i) : SOL, y + 11.5 + k * 11, m, { boy: 9, kalin: j === kalin, hiza: i ? 'sag' : 'sol' })));
        y += boy;
        p.yol([[SOL, y], [SAG, y]], { renk: CIZGI, kalinlik: 0.5 });
      });
    },
    grafik({ baslik, seriler, nokta, xAd, yAd, enX, enY }) {
      const kalan = ALT - y - 66;
      const boy = kalan >= 120 ? Math.min(178, kalan) : 178; // sayfada kalan yere sığacak kadar kısalır
      altBaslik(baslik, boy + 40);
      let x = SOL;
      y += 9;
      for (const s of [...seriler, ...(nokta ? [{ ad: nokta.ad, daire: true }] : [])]) {
        if (s.daire) p.daire(x + 5, y - 3, 3.5, '#1a1c21'); else p.yol([[x, y - 3], [x + 18, y - 3]], { renk: s.renk, kalinlik: 1.8, kesik: s.kesik ? '4 3' : '' });
        x += (s.daire ? 13 : 24) + p.metin(x + (s.daire ? 13 : 24), y, s.ad, { boy: 8.5 }) + 16;
      }
      const [xl, yl] = [adimlar(enX, 7), adimlar(enY, 5)];
      const [x0, y0, x1, y1] = [SOL + 34, y + 22, SAG - 4, y + boy - 12];
      const X = (v) => x0 + (v / xl.at(-1)) * (x1 - x0);
      const Y = (v) => y1 - (v / yl.at(-1)) * (y1 - y0);
      p.metin(SOL, y + 14, yAd, { boy: 8, renk: GRI });
      for (const v of yl) { p.yol([[x0, Y(v)], [x1, Y(v)]], { renk: CIZGI, kalinlik: 0.5 }); p.metin(x0 - 5, Y(v) + 3, sayi(v), { boy: 8, renk: GRI, hiza: 'sag' }); }
      for (const v of xl) p.metin(v === xl.at(-1) ? SAG : X(v), y1 + 11, sayi(v), { boy: 8, renk: GRI, hiza: v === xl.at(-1) ? 'sag' : 'orta' });
      p.metin(x1, y1 + 22, xAd, { boy: 8, renk: GRI, hiza: 'sag' });
      const en = yl.at(-1);
      for (const s of seriler) {
        const l = [];
        for (const [i, [a, b]] of s.noktalar.entries()) { // üstten taşan yerde kesilir
          if (b <= en) { l.push([X(a), Y(b)]); continue; }
          if (i) { const [c, d] = s.noktalar[i - 1]; if (d <= en) l.push([X(c + ((a - c) * (en - d)) / (b - d)), Y(en)]); }
          break;
        }
        p.yol(l, { renk: s.renk, kalinlik: 1.6, kesik: s.kesik ? '5 3' : '' });
      }
      if (nokta) p.daire(X(nokta.x), Y(nokta.y), 4.5, '#1a1c21', '#ffffff');
      y += boy + 14;
    },
    uyari({ baslik, liste }) {
      altBaslik(baslik);
      y += 2;
      const ad = { hata: secici(r.dil)('Hata', 'Error', 'Fehler'), uyari: secici(r.dil)('Uyarı', 'Warning', 'Warnung'), bilgi: secici(r.dil)('Bilgi', 'Note', 'Hinweis') };
      for (const u of liste) {
        const l = p.bol(u.yazi, EN - 72, 9);
        const boy = l.length * 12 + 8;
        yer(boy + 4);
        p.kutu(SOL, y, EN, boy, { hata: '#ffe3e3', uyari: '#fff3d6', bilgi: '#f1f3f6' }[u.ne]);
        p.metin(SOL + 9, y + 13, ad[u.ne], { boy: 9, kalin: true, renk: { hata: '#8f0000', uyari: '#5a3e00', bilgi: '#3f4550' }[u.ne] });
        l.forEach((m, i) => p.metin(SOL + 64, y + 13 + i * 12, m, { boy: 9 }));
        y += boy + 4;
      }
    },
    foto({ baslik, resimler, yazilar = [] }) {
      const ara = 14;
      const en = (EN - ara) / 2;
      const olcu = resimler.map((x) => { const o = Math.min(en / x.en, 215 / x.boy); return [x.en * o, x.boy * o]; });
      altBaslik(baslik, Math.max(...olcu.slice(0, 2).map(([, b]) => b)) + 21);
      y += 4;
      for (let i = 0; i < resimler.length; i += 2) {
        const boy = Math.max(...olcu.slice(i, i + 2).map(([, b]) => b));
        const alt = yazilar[i] || yazilar[i + 1] ? 13 : 0;
        yer(boy + alt + 12);
        resimler.slice(i, i + 2).forEach((x, k) => { p.resim(fotoAd.get(x), SOL + k * (en + ara), y, ...olcu[i + k]); if (yazilar[i + k]) p.metin(SOL + k * (en + ara), y + boy + 11, yazilar[i + k], { boy: 9, kalin: true }); });
        y += boy + alt + 12;
      }
    },
    not({ baslik, satirlar, koyu }) {
      altBaslik(baslik, 24);
      y += 3;
      for (const s of satirlar) for (const m of p.bol(s, EN, koyu ? 9 : 8.5)) { yer(12); y += 11.5; p.metin(SOL, y - 2, m, { boy: koyu ? 9 : 8.5, renk: koyu ? '#1a1c21' : GRI }); }
    }
  };

  for (r of sayfalar) {
    const c = secici(r.dil);
    yeniSayfa();
    p.metin(SOL, y, r.baslik, { boy: 20, kalin: true });
    y += 18;
    p.bol([r.proje, r.tarih || tarih.toLocaleDateString(DILLER[r.dil][1], { day: '2-digit', month: '2-digit', year: 'numeric' })].filter(Boolean).join('  ·  '), EN - 110, 10).forEach((m, i) => { if (i) y += 13; p.metin(SOL, y, m, { boy: 10, renk: GRI }); });
    y += 16;
    for (const b of r.bolumler) ciz[b.tur](b);
    if (r.not) ciz.not({ baslik: c('Not', 'Remarks', 'Bemerkung'), satirlar: r.not.split('\n') });
  }
  ait.forEach((s, i) => {
    const l = ait.map((x, k) => [x, k]).filter(([x]) => x === s);
    p.sayfaSec(i);
    p.metin(SOL, p.BOY - 28, s.altlik || secici(s.dil)('Kuramsal hesaptır; gerçek makinede ölçümle doğrulayın.', 'Theoretical calculation; verify by measurement on the real machine.', 'Theoretische Berechnung; an der realen Maschine durch Messung prüfen.'), { boy: 8, renk: GRI });
    p.metin(SAG, p.BOY - 28, `${l.findIndex(([, k]) => k === i) + 1} / ${l.length}`, { boy: 8, renk: GRI, hiza: 'sag' });
  });
  return p.bitir();
}
