/* Hava bıçağı hesabı. Tarayıcıya bağlı değildir, testler aynı kodu çalıştırır.

   Girdiler ALANLAR'daki düz alanlardır (yazı olarak). Kayıt tutulmaz.

   YÖNTEM. Hava ideal gazdır, kütle debisi (m) baştan sona aynıdır. Hesap ağızdan blowera doğru geriye yürür: verilen m için
   blowerın yenmesi gereken basınç bulunur (sistem). Blower eğrisiyle kesiştiği yer çalışma noktasıdır. "Hız istiyorum" kipi aynı
   işlevi ters çözer, bu yüzden iki kip birbirini tutar.
   1. Ortam: p = 101325·(1 − 2,25577e-5·h)^5,25588 (ISA standart atmosfer). Blower girişi = ortam − emiş filtresi kaybı.
   2. Blower çıkış sıcaklığı: T2 = T1 + T1·[(p2/p1)^0,2857 − 1]/verim. Mil gücü = m·cp·(T2 − T1): kaybın tümü havayı ısıtır sayılır.
      Boruda soğuma yok sayılır; uzun, yalıtımsız boruda gerçek hava daha soğuktur, hız birkaç % daha düşük çıkar.
   3. Boru: Δp0 = (f·L/D + ΣK)·γ·M²·p0/2 (Fanno akışı; düşük hızda ½ρv² ile aynıdır), 8 adımda. Laminer f = 64/Re, Re > 4000 Colebrook-White,
      arası doğrusal. Akışkanlık Sutherland (White, Fluid Mechanics).
   4. Ağız: m = Cd·A·p0·√(γ/RT0)·M·(1 + 0,2M²)^−3, izentropik ve sıkıştırılabilir. p0/p ≥ 1,893 olunca ağız ses hızında boğulur.
      Cd = Cc·Cv. Hız katsayısı Cv = 0,98. Jet hızı = Cv·izentropik hız; akış ağızdan sonra Cc oranında daralır (vena contracta).
   5. Parçadaki hız, düzlemsel serbest jet: V/V0 = √(5,32·h'/x), x < 5,32·h' iken V0 (çekirdek). Kaynak: Gutmark ve Wygnanski 1976,
      J. Fluid Mech. 73, 465-495 (A_u = 5,32, yarı hız genişliği 0,1·x; veri: torroja.dmt.upm.es AGARD SHL31). Sanal başlangıç 0 alındı.
      h' = Cc·h·(ρjet/ρortam): sıcak, seyrek jet aynı momentumla daha çabuk yavaşlar. x ağız boyunu geçince jet düzlemsel sayılamaz.
   6. Kuvvet = jet momentumu m·V0 (boğulmada + basınç payı): jetin tümü parçaya dik çarparsa.

   m³/h: blower debisi emiş ağzındaki havadır (sıcaklık, rakım ve filtreden sonraki basınçla). "Normal" seçilirse 0 °C, 1013,25 mbar.
   Katalog eğrisi 1,2 kg/m³ emiş havasına göre okunur; basınç gerçek yoğunlukla orantılı düzeltilir.
   Devir: debi ∝ n. Basınç santrifüjde ∝ n² (fan yasası), yan kanallıda ∝ n: Elektror 1SD 510-910 kataloğunda 50 → 60 Hz basınç oranı
   aynı orantılı debide 1,16-1,29 okunuyor (n¹ = 1,20, n² = 1,44).

   KATSAYILAR
   K (dirsek, T, vana): engineeringtoolbox.com, "Air Ducts - Minor Loss Coefficients" (d_208) ve "Minor loss coefficients pipes" (d_626).
   Pürüzlülük: engineeringtoolbox.com d_209. Telli hortum 3 mm: ASHRAE Fundamentals, kanal pürüzlülük sınıfı "rough" (1,0-4,6 mm).
   Cd: keskin yarık 0,611 (Kirchhoff, π/(π+2)) ve 45° yakınsayan dudak 0,746 (von Mises) daralma katsayıları × 0,98; damla gövde 0,95
   (hava bıçağı için yaygın üretici değeri, ölçüm değildir).
   Verim ön değerleri: yan kanallı 0,40 (Elektror kataloğunda anma motor gücünden hesaplanan 0,20-0,52), santrifüj 0,65 (varsayım). */

import { sayici, secici } from './dil.js';

const G = 1.4;
const R = 287.05;
const CP = (G * R) / (G - 1);
const US = (G - 1) / G;
export const NORMAL_YOGUNLUK = 101325 / (R * 273.15); // 1,292 kg/m³
const KATALOG_YOGUNLUK = 1.2;
const CV = 0.98;
const JET = 5.32;
const BOGULMA = 1.2 ** 3.5; // p0/p, M = 1

export const MALZEME = {
  paslanmaz: { ad: 'Paslanmaz boru', k: 0.015 }, celik: { ad: 'Siyah çelik boru', k: 0.045 }, galvaniz: { ad: 'Galvaniz boru', k: 0.15 }, pvc: { ad: 'PVC, PE, içi düz hortum', k: 0.007 },
  hortum: { ad: 'Telli (spiral) esnek hortum', k: 3 }, pasli: { ad: 'Paslı çelik', k: 0.5 }
};
export const DIRSEK = {
  genis: { ad: 'Geniş dönüşlü (R > çap)', k: 0.25, k45: 0.05 }, dar: { ad: 'Dar dönüşlü (R < çap)', k: 0.5, k45: 0.2 },
  keskin: { ad: 'Keskin, kaynaklı gönye', k: 1.3, k45: 0.5 }, disli: { ad: 'Dişli dirsek', k: 1.5, k45: 0.4 }
};
export const AGIZ = { yuvarlak: { ad: 'Damla gövde, yuvarlatılmış ağız', cd: 0.95 }, pahli: { ad: 'Pahlı dudak (yaklaşık 45°)', cd: 0.73 }, keskin: { ad: 'Sacda düz yarık, keskin kenar', cd: 0.6 }, ozel: { ad: 'Kendi katsayım (Cd)' } };
export const BLOWER_TIPI = { yankanal: { ad: 'Yan kanallı', verim: 40, us: 1 }, santrifuj: { ad: 'Santrifüj', verim: 65, us: 2 } };
export const NOKTA = 6;

/** Üretici kataloğundan: 50 Hz basınç eğrisi PDF'teki çizimin kendisinden okundu (m³/h emiş, mbar). En büyük motorun eğrisi.
    Elektror 9703404 1SD/2SD kataloğu (08.21), değerler 20 °C emişte, katalog toleransı ±%10 (s. 4) */
export const KATALOG_ADRES = 'https://www.elektror.com/fileadmin/Content/03_Beratung_Service/03_Downloads/Kataloge/9703404_1SD_2SD_DE_EN.pdf';
export const KATALOG = {
  e510: { ad: 'Elektror 1SD 510 (2,2 kW)', sayfa: 18, kw: 2.2, n: [[21, 310], [64, 245], [106, 179], [148, 112], [190, 52], [232, 0]] },
  e710: { ad: 'Elektror 1SD 710 (4 kW)', sayfa: 20, kw: 4, n: [[59, 350], [112, 279], [164, 207], [217, 136], [270, 65], [322, 0]] },
  e810: { ad: 'Elektror 1SD 810 (7,5 kW)', sayfa: 22, kw: 7.5, n: [[165, 420], [238, 333], [311, 247], [385, 161], [458, 78], [531, 0]] },
  e910: { ad: 'Elektror 1SD 910 (18,5 kW)', sayfa: 24, kw: 18.5, n: [[303, 500], [453, 415], [603, 313], [753, 205], [903, 99], [1052, 0]] }
};
export function katalogAlanlari(kimlik) {
  const k = KATALOG[kimlik];
  const a = { katalog: kimlik, blowerAdi: k.ad, blowerTipi: 'yankanal', egriTipi: 'nokta', debiEsas: 'emis', motorGucu: String(k.kw), hzKatalog: '50', verim: '' };
  k.n.forEach(([q, p], i) => { a[`q${i + 1}`] = String(q); a[`p${i + 1}`] = String(p); });
  return a;
}

/* ── Alanlar ── */

const blower = (k) => k.kip !== 'hedef';
const basit = (k) => blower(k) && k.egriTipi !== 'nokta';
/** ad, birim, en az, en çok, ön değer (boşsa kullanılır), gerek: boş bırakılamaz */
export const ALANLAR = {
  rakim: ['Rakım', 'm', 0, 4500, 0], sicaklikOrtam: ['Emiş havası', '°C', -30, 80, 20], filtre: ['Emiş filtresi kaybı', 'mbar', 0, 150, 0],
  maxDebi: ['En büyük debi', 'm³/h', 1, 100000, null, basit], maxBasinc: ['En büyük basınç', 'mbar', 1, 3000, null, basit],
  hz: ['Çalışma frekansı', 'Hz', 5, 400, 50], hzKatalog: ['Eğrinin frekansı', 'Hz', 5, 400, 50],
  verim: ['Blower verimi', '%', 15, 95, null], motorGucu: ['Motor gücü', 'kW', 0.05, 1000, null],
  hedefHiz: ['İstenen hız', 'm/s', 1, 400, null, (k) => !blower(k)],
  boruCap: ['Boru iç çapı', 'mm', 8, 1000, null, () => true], boruBoy: ['Boru uzunluğu', 'm', 0, 500, null, () => true],
  dirsek90: ['90° dirsek', 'adet', 0, 100, 0], dirsek45: ['45° dirsek', 'adet', 0, 100, 0], ekK: ['Vana, ek parça (K toplamı)', '', 0, 200, 0], ekKayip: ['Diğer kayıp', 'mbar', 0, 1000, 0],
  bicakSayisi: ['Bıçak sayısı', 'adet', 1, 20, 1], girisSayisi: ['Bıçak başına giriş', 'adet', 1, 10, 1],
  kolCap: ['Kol iç çapı', 'mm', 8, 1000, null], kolBoy: ['Kol uzunluğu', 'm', 0, 100, 0], kolDirsek: ['Koldaki 90° dirsek', 'adet', 0, 50, 0],
  agizBoy: ['Ağız genişliği', 'mm', 5, 10000, null, () => true], agizAcik: ['Ağız açıklığı', 'mm', 0.05, 50, null, () => true],
  cd: ['Debi katsayısı Cd', '', 0.3, 1, null, (k) => k.agizTipi === 'ozel'], girisK: ['Bıçak girişi K', '', 0, 10, 1], mesafe: ['Parçaya uzaklık', 'mm', 0, 5000, 50]
};
for (let i = 1; i <= NOKTA; i += 1) { ALANLAR[`q${i}`] = [`${i}. nokta debisi`, 'm³/h', 0, 100000, null]; ALANLAR[`p${i}`] = [`${i}. nokta basıncı`, 'mbar', 0, 3000, null]; }
const TAM = new Set(['dirsek90', 'dirsek45', 'bicakSayisi', 'girisSayisi', 'kolDirsek']);
const KULLANILIR = (k, ad) => (/^[qp]\d$/.test(ad) ? blower(k) && k.egriTipi === 'nokta' : ['maxDebi', 'maxBasinc'].includes(ad) ? basit(k) : ['hz', 'hzKatalog'].includes(ad) ? blower(k) : ad === 'hedefHiz' ? !blower(k) : ad === 'cd' ? k.agizTipi === 'ozel' : true);

/** Kullanıcının yazdığını saklanacak biçime çevirir: "1,5" → "1.5", "1.200" → "1200" (binlik nokta), "" → "", sayı değilse null */
export function yaziOku(metin) {
  let s = String(metin ?? '').replace(/\s/g, '');
  if (!s) return '';
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  return String(Number(s));
}

/** Kayıttaki yazılardan sayılar. eksik: alan adları, hatali: iletiler */
export function oku(k) {
  const g = { kip: blower(k) ? 'blower' : 'hedef' };
  const eksik = [];
  const hatali = [];
  const secenek = (ad, liste, vars) => { g[ad] = Object.hasOwn(liste, k[ad] ?? '') ? k[ad] : vars; };
  secenek('malzeme', MALZEME, 'paslanmaz');
  secenek('kolMalzeme', MALZEME, g.malzeme);
  secenek('dirsekTipi', DIRSEK, 'genis');
  secenek('agizTipi', AGIZ, 'yuvarlak');
  secenek('blowerTipi', BLOWER_TIPI, 'yankanal');
  g.egriTipi = k.egriTipi === 'nokta' ? 'nokta' : 'basit';
  g.debiEsas = k.debiEsas === 'normal' ? 'normal' : 'emis';
  g.hedefYer = k.hedefYer === 'parca' ? 'parca' : 'agiz';
  for (const [ad, [yazi, birim, alt, ust, vars, gerek]] of Object.entries(ALANLAR)) {
    if (!KULLANILIR(k, ad)) continue;
    const s = String(k[ad] ?? '').trim();
    if (!s) { g[ad] = vars; if (gerek && gerek(k)) eksik.push(ad); continue; }
    const n = Number(s.replace(',', '.'));
    if (!Number.isFinite(n)) hatali.push(`${yazi}: sayı yazın.`);
    else if (n < alt || n > ust) hatali.push(`${yazi} ${alt.toLocaleString('tr-TR')} ile ${ust.toLocaleString('tr-TR')} ${birim} arasında olmalı.`.replace('  ', ' '));
    else if (TAM.has(ad) && !Number.isInteger(n)) hatali.push(`${yazi} tam sayı olmalı.`);
    else g[ad] = n;
  }
  g.verim ??= BLOWER_TIPI[g.blowerTipi].verim;
  if (g.agizTipi !== 'ozel') g.cd = AGIZ[g.agizTipi].cd;
  if (g.kip === 'blower' && g.egriTipi === 'nokta') {
    g.noktalar = [];
    for (let i = 1; i <= NOKTA; i += 1) {
      const [q, p] = [g[`q${i}`], g[`p${i}`]];
      if (q != null && p != null) g.noktalar.push([q, p]);
      else if (q != null || p != null) hatali.push(`Eğrinin ${i}. noktasında debi ve basınç birlikte yazılmalı.`);
    }
    g.noktalar.sort((a, b) => a[0] - b[0]);
    if (g.noktalar.some((n, i) => i && n[0] === g.noktalar[i - 1][0])) hatali.push('Eğride aynı debi iki kez yazılmış.');
    else if (g.noktalar.length < 2 && !hatali.length) eksik.push('noktalar');
  }
  return { g, eksik, hatali };
}
export const alanAdi = (ad) => (ad === 'noktalar' ? 'Blower eğrisi (en az 2 nokta)' : ALANLAR[ad][0]);

/* ── Akış ── */

export const ortamBasinci = (rakim) => 101325 * (1 - 2.25577e-5 * rakim) ** 5.25588;
export const akiskanlik = (T) => 1.716e-5 * (T / 273.15) ** 1.5 * (273.15 + 110.4) / (T + 110.4);

/** Darcy sürtünme katsayısı; e = pürüzlülük / çap */
export function surtunme(Re, e) {
  if (!(Re > 0)) return 0;
  if (Re < 2300) return 64 / Re;
  if (Re < 4000) return 64 / 2300 + (surtunme(4000, e) - 64 / 2300) * (Re - 2300) / 1700;
  let x = -1.8 * Math.log10((e / 3.7) ** 1.11 + 6.9 / Re); // Haaland ile başla, 1/√f için Colebrook-White
  for (let i = 0; i < 12; i += 1) {
    const y = -2 * Math.log10(e / 3.7 + 2.51 * x / Re);
    const bitti = Math.abs(y - x) < 1e-10;
    x = y;
    if (bitti) break;
  }
  return 1 / (x * x);
}

/** Boruda toplam basınç p0, kesit A, debi m iken Mach (ses altı). Sığmıyorsa 1 */
function mach(m, T0, A, p0) {
  const f = m * Math.sqrt(R * T0 / G) / (A * p0);
  if (f >= 1.2 ** -3) return 1;
  let M = f;
  for (let i = 0; i < 40; i += 1) {
    const y = 1 + 0.2 * M * M;
    const d = (f - M * y ** -3) / (y ** -4 * (1 - M * M));
    M = Math.min(M + d, (1 + M) / 2);
    if (Math.abs(d) < 1e-12) break;
  }
  return M;
}

/** Ağızdan m geçmesi için gereken bıçak içi basınç ve ağızdaki durum. A: toplam ağız alanı */
export function agiz(m, T0, pOrtam, A, cd) {
  const k = m * Math.sqrt(R * T0 / G) / (cd * A * pOrtam);
  const k2 = k * k;
  let M = Math.sqrt(2 * k2 / (1 + Math.sqrt(1 + 0.8 * k2))); // k² = M²(1 + 0,2M²); küçük k'da yuvarlama yapmayan yazım
  const bogulmus = M >= 1;
  let p0;
  if (bogulmus) { M = 1; p0 = k * pOrtam * 1.2 ** 3; } else p0 = pOrtam * (1 + 0.2 * M * M) ** 3.5;
  const p = bogulmus ? p0 / BOGULMA : pOrtam;
  const T = T0 / (1 + 0.2 * M * M);
  const cv = Math.max(CV, cd);
  const cc = cd / cv;
  const ideal = M * Math.sqrt(G * R * T);
  return { p0, p, T, M, bogulmus, yogunluk: p / (R * T), hiz: cv * ideal, ortalama: cd * ideal, cc, kuvvet: m * cv * ideal + (p - pOrtam) * cc * A };
}

/** Bölgedeki kayıp: aşağı uçtaki p0'dan yukarı uçtakine. K sabit, n adım */
function geri(durum, m, T0, A, K, n = 1) {
  if (!K) return 0;
  const alt = m * Math.sqrt(R * T0 / G) / (A * 1.2 ** -3);
  if (durum.p0 < alt) { durum.p0 = alt * (1 + 1e-9); durum.boruBogulmus = true; }
  const bas = durum.p0;
  for (let i = 0; i < n; i += 1) {
    let u = durum.p0;
    for (let j = 0; j < 4; j += 1) {
      const orta = (durum.p0 + u) / 2;
      const y = durum.p0 + (K / n) * orta * G * mach(m, T0, A, orta) ** 2 / 2;
      const bitti = Math.abs(y - u) < 1e-9 * y;
      u = y;
      if (bitti) break;
    }
    durum.p0 = u;
  }
  return durum.p0 - bas;
}

function hazirla(g) {
  const daire = (mm) => Math.PI * (mm / 1000) ** 2 / 4;
  const pOrtam = ortamBasinci(g.rakim);
  const T1 = g.sicaklikOrtam + 273.15;
  const pGiris = pOrtam - g.filtre * 100;
  const kollar = g.bicakSayisi * g.girisSayisi;
  const kolCap = g.kolCap || g.boruCap;
  return { ...g, pOrtam, T1, pGiris, rhoGiris: pGiris / (R * T1), rhoOrtam: pOrtam / (R * T1), kollar, kolCap, A1: daire(g.boruCap), A2: daire(kolCap), Aagiz: g.bicakSayisi * g.agizBoy * g.agizAcik * 1e-6 };
}

/** m (kg/s) için bütün sistem: gereken blower basıncı, sıcaklık, kayıplar */
function sistem(s, m) {
  let T0 = s.sonT || s.T1; // aramada komşu debinin sıcaklığından başlar
  let y;
  for (let i = 0; i < 80; i += 1) {
    y = yuru(s, m, T0);
    const yeni = s.T1 + s.T1 * ((y.p0 / s.pGiris) ** US - 1) / (s.verim / 100);
    const fark = Math.abs(yeni - T0);
    T0 = yeni;
    if (fark < 1e-7) break;
  }
  s.sonT = T0;
  return { ...y, m, T0, dp: y.p0 - s.pGiris, guc: m * CP * (T0 - s.T1) };
}
function yuru(s, m, T0) {
  const mu = akiskanlik(T0);
  const a = agiz(m, T0, s.pOrtam, s.Aagiz, s.cd);
  const d = { p0: a.p0, boruBogulmus: false };
  const kayip = {};
  const D = DIRSEK[s.dirsekTipi];
  const boru = (mb, mm, A, L, malzeme) => { // çap mm
    const Re = 4 * mb / (Math.PI * mm / 1000 * mu);
    const f = surtunme(Re, MALZEME[malzeme].k / mm);
    return { Re, f, K: f * L / (mm / 1000) };
  };
  const mk = m / s.kollar;
  const onceki = d.p0;
  kayip.giris = geri(d, mk, T0, s.A2, s.girisK);
  const kolUc = d.p0;
  const kol = boru(mk, s.kolCap, s.A2, s.kolBoy, s.kolMalzeme);
  kayip.kol = geri(d, mk, T0, s.A2, s.kolDirsek * D.k) + geri(d, mk, T0, s.A2, kol.K, 8);
  const oran = s.A2 / s.A1;
  // Birden çok kol: T'den kola 1,0 (ana hızla). Tek kol: ani daralma 0,5(1 − A2/A1) kol hızıyla, ani genişleme (1 − A1/A2)² boru hızıyla
  kayip.dagitim = s.kollar > 1 ? geri(d, m, T0, s.A1, 1) : oran < 1 ? geri(d, m, T0, s.A2, 0.5 * (1 - oran)) : oran > 1 ? geri(d, m, T0, s.A1, (1 - 1 / oran) ** 2) : 0;
  const boruUc = d.p0;
  kayip.ek = geri(d, m, T0, s.A1, s.ekK);
  kayip.dirsek = geri(d, m, T0, s.A1, s.dirsek90 * D.k + s.dirsek45 * D.k45);
  const ana = boru(m, s.boruCap, s.A1, s.boruBoy, s.malzeme);
  kayip.surtunme = geri(d, m, T0, s.A1, ana.K, 8);
  kayip.diger = s.ekKayip * 100;
  d.p0 += kayip.diger;
  kayip.filtre = s.filtre * 100;
  kayip.agiz = onceki - s.pOrtam;
  // Boru ses hızında boğulmuşsa sıçrayan basınç da görünsün, toplam blower basıncına eşit kalsın
  const fark = d.p0 - s.pGiris - Object.values(kayip).reduce((t, x) => t + x, 0);
  if (d.boruBogulmus) kayip.bogulma = fark;
  const hiz = (mb, A, p0) => { const M = mach(mb, T0, A, p0); return { M, v: M * Math.sqrt(G * R * T0 / (1 + 0.2 * M * M)) }; };
  return { p0: d.p0, ag: a, kayip, boruBogulmus: d.boruBogulmus, f: ana.f, Re: ana.Re, boru: hiz(m, s.A1, boruUc), kol: hiz(mk, s.A2, kolUc) };
}

/** Düzlemsel serbest jette x (mm) uzaktaki eksen hızı */
function parcada(s, y) {
  const h = y.ag.cc * s.agizAcik * (y.ag.yogunluk / s.rhoOrtam);
  return { cekirdek: JET * h, hiz: y.ag.hiz * (s.mesafe > JET * h ? Math.sqrt(JET * h / s.mesafe) : 1), genislik: Math.max(s.agizAcik, 0.2 * s.mesafe) };
}

/* ── Blower eğrisi ── */

/** Emiş m³/h → mbar. Noktalar arası tekdüze kübik (Fritsch-Carlson): eğri noktaların arasında taşmaz */
export function egriKur(g, rhoGiris) {
  const r = g.hz / g.hzKatalog;
  const kq = r * (g.debiEsas === 'normal' ? NORMAL_YOGUNLUK / KATALOG_YOGUNLUK : 1);
  const kp = r ** BLOWER_TIPI[g.blowerTipi].us * rhoGiris / KATALOG_YOGUNLUK;
  if (g.egriTipi !== 'nokta') {
    const qSon = g.maxDebi * kq;
    const us = g.blowerTipi === 'santrifuj' ? 2 : 1;
    return { qIlk: 0, qSon, p: (q) => g.maxBasinc * kp * (1 - Math.min(1, q / qSon) ** us), noktalar: [] };
  }
  const n = g.noktalar.map(([q, p]) => [q * kq, p * kp]);
  const e = n.slice(1).map((b, i) => (b[1] - n[i][1]) / (b[0] - n[i][0]));
  const t = n.map((_, i) => (i === 0 ? e[0] : i === n.length - 1 ? e.at(-1) : e[i - 1] * e[i] <= 0 ? 0 : (e[i - 1] + e[i]) / 2));
  e.forEach((x, i) => {
    if (x === 0) { t[i] = 0; t[i + 1] = 0; return; }
    const [a, b] = [t[i] / x, t[i + 1] / x];
    const u = Math.hypot(a, b);
    if (u > 3) { t[i] = 3 * a / u * x; t[i + 1] = 3 * b / u * x; }
  });
  return {
    qIlk: n[0][0], qSon: n.at(-1)[0], noktalar: n,
    p(q) {
      const i = Math.max(0, Math.min(n.length - 2, n.findIndex((b) => b[0] >= q) - 1));
      const w = n[i + 1][0] - n[i][0];
      const x = Math.max(0, Math.min(1, (q - n[i][0]) / w));
      const [x2, x3] = [x * x, x * x * x];
      return n[i][1] * (2 * x3 - 3 * x2 + 1) + w * t[i] * (x3 - 2 * x2 + x) + n[i + 1][1] * (3 * x2 - 2 * x3) + w * t[i + 1] * (x3 - x2);
    }
  };
}

/* ── Çözüm ── */

const ikiye = (a, b, artiMi, n = 36) => { for (let i = 0; i < n; i += 1) { const o = (a + b) / 2; if (artiMi(o)) a = o; else b = o; } return (a + b) / 2; };

/** @returns { y } ya da { neden } */
function coz(s, egri) {
  const kg = (q) => q * s.rhoGiris / 3600;
  if (s.kip === 'hedef') {
    const v = (m) => { const y = sistem(s, m); return { y, v: s.hedefYer === 'parca' ? parcada(s, y).hiz : y.ag.hiz }; };
    let ust = s.cd * s.Aagiz * s.pOrtam * 1e-3 / Math.sqrt(R * s.T1);
    let son = v(ust);
    while (son.v < s.hedefHiz && !son.y.ag.bogulmus && !son.y.boruBogulmus) { ust *= 1.3; son = v(ust); }
    if (son.v < s.hedefHiz) {
      const tikali = son.y.boruBogulmus && !son.y.ag.bogulmus;
      return { neden: tikali ? 'boru' : 'ses', enCok: son.v };
    }
    const m = ikiye(0, ust, (o) => o === 0 || v(o).v < s.hedefHiz);
    return { y: sistem(s, m) };
  }
  const fark = (q) => egri.p(q) * 100 - sistem(s, kg(q)).dp;
  if (fark(egri.qSon) > 0) return { neden: 'sagda' };
  let b = egri.qSon;
  const adim = (egri.qSon - egri.qIlk) / 50;
  for (let i = 1; i <= 50; i += 1) { // en sağdaki kesişim kararlı çalışma noktasıdır
    const a = i === 50 ? egri.qIlk : egri.qSon - i * adim;
    if (fark(Math.max(a, 1e-6)) > 0) return { y: sistem(s, kg(ikiye(a, b, (q) => fark(q) > 0))) };
    b = a;
  }
  return { neden: 'solda' };
}

const KAYIP_ADI = { filtre: 'Emiş filtresi', surtunme: 'Boru sürtünmesi', dirsek: 'Dirsekler', ek: 'Vana ve ek parçalar', diger: 'Diğer', dagitim: 'Kollara ayrılma, kesit değişimi', kol: 'Kollar', giris: 'Bıçak girişi', bogulma: 'Boruda ses hızı sınırı', agiz: 'Ağızda hıza dönüşen' };
const yaz = (n, b = 0) => n.toLocaleString('tr-TR', { maximumFractionDigits: b });

const ozet = (s, y) => {
  const j = parcada(s, y);
  return {
    hiz: y.ag.hiz, parcaHiz: j.hiz, ortalamaHiz: y.ag.ortalama, cekirdek: j.cekirdek, jetGenislik: j.genislik,
    kutle: y.m, debi: y.m / s.rhoGiris * 3600, debiNormal: y.m / NORMAL_YOGUNLUK * 3600, basinc: y.dp / 100, bicakBasinc: (y.ag.p0 - s.pOrtam) / 100,
    sicaklik: y.T0 - 273.15, agizSicaklik: y.ag.T - 273.15, guc: y.guc / 1000, kuvvet: y.ag.kuvvet, kuvvetMetre: y.ag.kuvvet / (s.bicakSayisi * s.agizBoy / 1000),
    mach: y.ag.M, bogulmus: y.ag.bogulmus, boruBogulmus: y.boruBogulmus, boruHiz: y.boru.v, boruMach: y.boru.M, kolHiz: y.kol.v, kolMach: y.kol.M, f: y.f, Re: y.Re,
    kayiplar: Object.entries(KAYIP_ADI).filter(([a]) => y.kayip[a] > 0).map(([a, ad]) => ({ kimlik: a, ad, mbar: y.kayip[a] / 100 }))
  };
};

/** @returns { durum: 'eksik', eksik, hatali } | { durum: 'yok', neden, ileti, grafik } | { durum: 'tamam', …ozet, uyarilar, oneriler, grafik, g } */
export function hesapla(kayit, dil = 'tr') {
  const { g, eksik, hatali } = oku(kayit);
  if (eksik.length || hatali.length) return { durum: 'eksik', eksik, hatali };
  const s = hazirla(g);
  const egri = g.kip === 'blower' ? egriKur(g, s.rhoGiris) : null;
  const c = coz(s, egri);
  const grafik = grafikVerisi(s, egri, c.y);
  if (!c.y) return { durum: 'yok', neden: c.neden, ileti: yokIletisi(s, c), grafik, g };
  const o = ozet(s, c.y);
  return { durum: 'tamam', ...o, g, uyarilar: uyarilar(s, egri, o, dil), oneriler: oneriler(g, o), grafik };
}

function yokIletisi(s, c) {
  if (c.neden === 'sagda') return 'Çalışma noktası yok: sistem o kadar az direnç gösteriyor ki blower, yazdığınız eğrinin sağında kalıyor. Eğriye daha büyük debili (basıncı düşük) bir nokta ekleyin ya da ağız açıklığını küçültün.';
  if (c.neden === 'solda') return 'Çalışma noktası yok: sistem, blowerın verebildiğinden fazla basınç istiyor. Ağız açıklığını ya da boru çapını büyütün, sabit kayıpları azaltın. Yazdığınız en yüksek basınç katalogdaki sınırsa, gerçekte emniyet ventili açar.';
  if (c.neden === 'boru') return `Bu hıza ulaşılamaz: hava boruda ya da kolda ses hızına dayanıyor. Boru çapını büyütün. En çok ${yaz(c.enCok)} m/s.`;
  return s.hedefYer === 'parca'
    ? `Parçada bu hıza ulaşılamaz: ağız ses hızına dayandığında bile parçada en çok ${yaz(c.enCok)} m/s olur. Bıçağı yaklaştırın ya da ağız açıklığını büyütün.`
    : `Bu hıza ulaşılamaz: daralan ağızda hava ses hızını geçemez, burada en çok ${yaz(c.enCok)} m/s.`;
}

function grafikVerisi(s, egri, y) {
  const kg = (q) => q * s.rhoGiris / 3600;
  const cal = y ? { q: y.m / s.rhoGiris * 3600, p: y.dp / 100 } : null;
  const qSon = egri ? egri.qSon : cal ? cal.q * 1.5 : 0;
  if (!qSon) return null;
  const N = 40;
  const dizi = (a, b, fn) => Array.from({ length: N + 1 }, (_, i) => { const q = a + (b - a) * i / N; return [q, fn(q)]; });
  return { cal, blower: egri && dizi(egri.qIlk, egri.qSon, egri.p), noktalar: egri ? egri.noktalar : [], sistem: dizi(0, 1, () => 0).map(([x]) => { const q = qSon * x * x; return [q, sistem(s, kg(Math.max(q, 1e-6))).dp / 100]; }) };
}

/* ── Uyarı ve öneriler ── */

function uyarilar(s, egri, o, dil) {
  const l = [];
  const c = secici(dil);
  const f = sayici(dil);
  const n = (x, b = 0) => f(x, b, true);
  const ekle = (tur, tr, en, de) => l.push({ tur, metin: c(tr, en, de) });
  const pay = (...k) => o.kayiplar.filter((x) => k.includes(x.kimlik)).reduce((t, x) => t + x.mbar, 0) / o.basinc;
  if (o.boruBogulmus) ekle('hata', 'Hava boruda ya da kolda ses hızına dayanıyor. Boru bu debi için çok dar, sonuç yalnız sınırı gösterir.', 'Air reaches sonic velocity in the pipe or branch. The pipe is far too narrow for this flow; the result only shows the limit.', 'Die Luft erreicht im Rohr oder Abzweig Schallgeschwindigkeit. Das Rohr ist für diesen Volumenstrom viel zu eng; das Ergebnis zeigt nur die Grenze.');
  else if (Math.max(o.boruMach, o.kolMach) > 0.3) ekle('uyari', 'Boruda hız çok yüksek (ses hızının %30’undan fazla). Dirsek kayıpları burada hesaptan büyük çıkar, boruyu büyütün.', 'Very high pipe velocity (above 30 % of the speed of sound). Real elbow losses exceed the calculation; use a larger pipe.', 'Sehr hohe Rohrgeschwindigkeit (über 30 % der Schallgeschwindigkeit). Reale Bogenverluste sind größer als berechnet; größeres Rohr verwenden.');
  if (o.bogulmus) ekle('uyari', 'Ağız ses hızında boğulmuş: basıncı artırmak çıkış hızını artırmaz. Jet ağızdan sonra genleşir, parçadaki hız yaklaşıktır.', 'The slot is choked at sonic velocity: more pressure does not increase the outlet velocity. The jet expands after the slot; the velocity at the part is approximate.', 'Der Spalt ist mit Schallgeschwindigkeit gesperrt: mehr Druck erhöht die Austrittsgeschwindigkeit nicht. Der Strahl expandiert danach; die Geschwindigkeit am Teil ist ein Näherungswert.');
  const yol = pay('surtunme', 'dirsek', 'ek', 'dagitim', 'kol', 'giris', 'bogulma');
  if (yol > 0.25) ekle('uyari', `Boru yolundaki kayıp, blower basıncının yüzde ${n(yol * 100)} kadarı. Boru ya da kol çapı dar.`, `Pipe losses are about ${n(yol * 100)} % of the blower pressure. The pipe or branch diameter is too small.`, `Die Rohrverluste betragen etwa ${n(yol * 100)} % des Gebläsedrucks. Rohr- oder Abzweigdurchmesser ist zu klein.`);
  const enHiz = Math.max(o.boruHiz, o.kolHiz);
  if (enHiz > 30 && !o.boruBogulmus) ekle('bilgi', `${o.kolHiz > o.boruHiz ? 'Kolda' : 'Boruda'} hız ${n(enHiz)} m/s. Pratik kural: 30 m/s altı daha sessiz ve az kayıplıdır.`, `Velocity in the ${o.kolHiz > o.boruHiz ? 'branch' : 'pipe'} is ${n(enHiz)} m/s. Rule of thumb: below 30 m/s is quieter with lower losses.`, `Geschwindigkeit im ${o.kolHiz > o.boruHiz ? 'Abzweig' : 'Rohr'} ${n(enHiz)} m/s. Faustregel: unter 30 m/s ist leiser und verlustärmer.`);
  // Girişteki hava hızının basıncı bıçak içi basınca göre büyükse ağız boyunca eşit dağılmaz
  const dinamik = (1 + 0.2 * o.kolMach ** 2) ** 3.5 - 1;
  if (dinamik * s.pOrtam / 100 > 0.1 * o.bicakBasinc) ekle('uyari', 'Bıçağa giriş hızı, bıçak içi basınca göre yüksek: hava ağız boyunca eşit dağılmayabilir. Giriş sayısını ya da kol çapını artırın.', 'Knife inlet velocity is high relative to the internal pressure: air may not distribute evenly along the slot. Add inlets or enlarge the branches.', 'Eintrittsgeschwindigkeit ist im Verhältnis zum Innendruck hoch: die Luft verteilt sich eventuell ungleichmäßig. Mehr Eintritte oder größere Abzweige vorsehen.');
  if (egri) {
    if (s.egriTipi === 'basit') ekle('bilgi', `Eğri, en büyük debi ve basınçtan ${s.blowerTipi === 'santrifuj' ? 'parabol' : 'doğru'} olarak yaklaşık çizildi. Katalogdan nokta yazarsanız sonuç kesinleşir.`, `The blower curve is approximated from maximum flow and pressure (${s.blowerTipi === 'santrifuj' ? 'parabola' : 'straight line'}). Catalogue points give a more accurate result.`, `Die Gebläsekennlinie ist aus Maximalvolumenstrom und -druck angenähert (${s.blowerTipi === 'santrifuj' ? 'Parabel' : 'Gerade'}). Katalogpunkte liefern ein genaueres Ergebnis.`);
    const q = o.debi;
    const d = (egri.qSon - egri.qIlk) * 0.01;
    if (egri.p(Math.min(egri.qSon, q + d)) > egri.p(Math.max(egri.qIlk, q - d))) ekle('uyari', 'Çalışma noktası eğrinin yükselen kolunda: blower burada dalgalanabilir (pompaj). Debiyi artırın.', 'Operating point is on the rising part of the curve: the blower may surge. Increase the flow.', 'Betriebspunkt liegt auf dem steigenden Ast: das Gebläse kann pumpen. Volumenstrom erhöhen.');
    else if (s.egriTipi === 'nokta' && q < egri.qIlk + 0.08 * (egri.qSon - egri.qIlk)) ekle('uyari', 'Çalışma noktası eğrinin sol ucunda. Katalogda uç, izin verilen en büyük basınçtır: emniyet ventili açabilir, blower ısınır.', 'Operating point is at the left end of the curve, the highest permitted pressure: the relief valve may open and the blower heats up.', 'Betriebspunkt liegt am linken Kennlinienende, dem höchsten zulässigen Druck: das Sicherheitsventil kann öffnen, das Gebläse erwärmt sich.');
    else if (s.egriTipi === 'basit' && q < 0.2 * egri.qSon) ekle('uyari', 'Blower çok kısık çalışıyor (en büyük debinin %20’sinden az). Isınma ve pompaj sınırını katalogdan denetleyin.', 'The blower is heavily throttled (below 20 % of maximum flow). Check heating and surge limits in the catalogue.', 'Das Gebläse ist stark gedrosselt (unter 20 % des Maximalvolumenstroms). Erwärmung und Pumpgrenze im Katalog prüfen.');
    if (s.hz > s.hzKatalog) ekle('bilgi', 'Katalog frekansının üstünde güç isteği hızla artar. Motorun ve blowerın izin verilen devrini denetleyin.', 'Above the catalogue frequency the power demand rises quickly. Check the permitted speed of motor and blower.', 'Oberhalb der Katalogfrequenz steigt der Leistungsbedarf schnell. Zulässige Drehzahl von Motor und Gebläse prüfen.');
  }
  if (s.motorGucu && o.guc > s.motorGucu) ekle('hata', `Gereken mil gücü yaklaşık ${n(o.guc, 1)} kW, motor ${n(s.motorGucu, 1)} kW. Motor aşırı yüklenir.`, `Required shaft power is about ${n(o.guc, 1)} kW, motor ${n(s.motorGucu, 1)} kW. The motor is overloaded.`, `Erforderliche Wellenleistung etwa ${n(o.guc, 1)} kW, Motor ${n(s.motorGucu, 1)} kW. Der Motor wird überlastet.`);
  if (o.sicaklik > 80) ekle('uyari', `Hava yaklaşık ${n(o.sicaklik)} °C çıkıyor: hortum, conta ve parça için sıcaklık sınırını denetleyin.`, `Air leaves the blower at about ${n(o.sicaklik)} °C: check temperature limits of hoses, seals and parts.`, `Die Luft verlässt das Gebläse mit etwa ${n(o.sicaklik)} °C: Temperaturgrenzen von Schläuchen, Dichtungen und Teilen prüfen.`);
  if (s.mesafe > s.agizBoy) ekle('uyari', 'Parça, ağız genişliğinden daha uzakta: jet yanlardan da dağılır, parçadaki hız hesaptan düşük olur.', 'The part is farther away than the slot length: the jet also spreads sideways and the real velocity is lower.', 'Das Teil ist weiter entfernt als die Spaltlänge: der Strahl weitet sich auch seitlich auf, die reale Geschwindigkeit ist geringer.');
  if (o.parcaHiz < 25) ekle('uyari', `Parçada hız ${n(o.parcaHiz)} m/s, düşük. Plant Services dergisi üfleme için malzemeye göre 25-203 m/s (5.000-40.000 fpm) verir.`, `Velocity at the part is low: ${n(o.parcaHiz)} m/s. Plant Services magazine quotes 25-203 m/s (5,000-40,000 fpm) for blow-off, depending on the material.`, `Geschwindigkeit am Teil ist niedrig: ${n(o.parcaHiz)} m/s. Die Zeitschrift Plant Services nennt je nach Material 25-203 m/s (5.000-40.000 fpm) zum Abblasen.`);
  else ekle('bilgi', 'Kurutma için gereken hız parçaya ve sıvıya göre değişir: Plant Services dergisi 25-203 m/s (5.000-40.000 fpm) ve 25-50 mm uzaklık önerir. Kendi parçanızda deneyin.', 'The velocity needed for drying depends on part and liquid: Plant Services magazine suggests 25-203 m/s (5,000-40,000 fpm) at 25-50 mm. Test on your own part.', 'Die zum Trocknen nötige Geschwindigkeit hängt von Teil und Flüssigkeit ab: Die Zeitschrift Plant Services empfiehlt 25-203 m/s (5.000-40.000 fpm) bei 25-50 mm. Am eigenen Teil testen.');
  const sira = { hata: 0, uyari: 1, bilgi: 2 };
  return l.sort((a, x) => sira[a.tur] - sira[x.tur]);
}

/** Tek bir şey değişseydi ne olurdu? Blower kipinde hızlar, hedef kipinde basınç ve güç */
function oneriler(g, o) {
  const dene = (yama) => {
    const s = hazirla({ ...g, ...yama });
    const c = coz(s, g.kip === 'blower' ? egriKur(s, s.rhoGiris) : null);
    return c.y ? ozet(s, c.y) : null;
  };
  const buyuk = (d) => [25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300, 400, 500, 600, 800, 1000].find((x) => x >= d * 1.15);
  const l = [];
  const ekle = (ad, yama) => { const y = dene(yama); if (y) l.push({ ad, hiz: y.hiz, parcaHiz: y.parcaHiz, basinc: y.basinc, guc: y.guc, debi: y.debi }); };
  const cap = buyuk(g.boruCap);
  if (cap) ekle(`Boru Ø${yaz(g.boruCap, 1)} → Ø${cap}`, { boruCap: cap });
  const kol = g.kolCap && buyuk(g.kolCap);
  if (kol) ekle(`Kol Ø${yaz(g.kolCap, 1)} → Ø${kol}`, { kolCap: kol });
  if (g.boruBoy >= 1) ekle(`Boru boyu ${yaz(g.boruBoy, 2)} → ${yaz(g.boruBoy / 2, 2)} m`, { boruBoy: g.boruBoy / 2 });
  if (g.dirsekTipi !== 'genis' && g.dirsek90 + g.dirsek45 + g.kolDirsek > 0) ekle('Dirsekler geniş dönüşlü', { dirsekTipi: 'genis' });
  if (g.agizAcik * 0.75 >= 0.05) ekle(`Ağız açıklığı ${yaz(g.agizAcik, 2)} → ${yaz(g.agizAcik * 0.75, 2)} mm`, { agizAcik: g.agizAcik * 0.75 });
  if (g.agizAcik * 1.25 <= 50) ekle(`Ağız açıklığı ${yaz(g.agizAcik, 2)} → ${yaz(g.agizAcik * 1.25, 2)} mm`, { agizAcik: g.agizAcik * 1.25 });
  if (g.mesafe >= 10) ekle(`Parçaya uzaklık ${yaz(g.mesafe)} → ${yaz(g.mesafe / 2)} mm`, { mesafe: g.mesafe / 2 });
  return l;
}

/* ── Başlangıç ── */

/** Sayfa açılınca gelen hesap: katalogdaki bir blower, olağan boru ve ağız */
export const BASLANGIC = { kip: 'blower', hedefYer: 'agiz', malzeme: 'paslanmaz', dirsekTipi: 'genis', agizTipi: 'yuvarlak', ...katalogAlanlari('e810'), boruCap: '80', boruBoy: '4', dirsek90: '3', agizBoy: '600', agizAcik: '1', mesafe: '50', hedefHiz: '120' };
