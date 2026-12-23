/* Yıkama hattında pompa hesabı: tank → emiş → pompa → basma borusu → hücre içi kollektör → nozzle. Tarayıcıya bağlı değildir.

   Çalışma noktası, pompanın eğrisi ile hattın istediğinin kesiştiği debidir:
     Hpompa(Q) = (nozzle yüksekliği − tank su seviyesi) + emiş kaybı + basma kaybı + kollektör kaybı + filtre kaybı + nozzle basıncı/(ρg)
   Boru:       Darcy-Weisbach, h = f·(L/D)·v²/2g. f: Re < 2300'de 64/Re, Re > 4000'de Colebrook-White, arada doğrusal geçiş
   Bağlantı:   h = K·v²/2g, K = n·fT (Crane TP-410'un yöntemi: fT, aynı çapta temiz çelik borunun tam türbülanslı sürtünme katsayısı)
   Kollektör:  suyunu yol boyunca dağıtır, kaybı aynı debiyi sonuna kadar taşıyan borunun yaklaşık üçte biridir
   Nozzle:     q = qref·√((p/pref)·(1000/ρ)); ya da delikten q = Cd·A·√(2p/ρ)
   Frekans:    benzerlik yasaları, Q ~ n, H ~ n², P ~ n³ (NPSH ~ n² kabulü yaklaşıktır)
   Emiş:       NPSHvar = (patm − pbuhar)/(ρg) + tank seviyesi − emiş kaybı
   Su:         yoğunluk Kell (1975), viskozite Vogel, buhar basıncı Antoine bağıntısı; birkaç % deterjanlı su, su sayılır.
   Pompa eğrisinin noktaları arası tekdüze kübik (PCHIP) ile geçilir; yayımlanmış aralığın dışına çıkılmaz. */

import { sayici, secici } from './dil.js';

export const G = 9.80665;

/* ── Seçenekler ── */

/** Paslanmaz boru, ISO 1127 dış çap ve 2 mm et: [ad, iç çap mm] */
export const BORULAR = [['DN15', 17.3], ['DN20', 22.9], ['DN25', 29.7], ['DN32', 38.4], ['DN40', 44.3], ['DN50', 56.3], ['DN65', 72.1], ['DN80', 84.9], ['DN100', 110.3], ['DN125', 135.7], ['DN150', 164.3]];
/** Mutlak pürüzlülük, mm */
export const MALZEME = { paslanmaz: ['Paslanmaz çelik', 0.03], celik: ['Siyah çelik', 0.045], galvaniz: ['Galvaniz', 0.15], plastik: ['PVC, PP, PE', 0.0015], hortum: ['Hortum', 0.03] };
/** Crane TP-410 eşdeğer uzunluk çarpanları: K = n·fT */
export const PARCA = { d90: ['90° dirsek', 30], d90u: ['90° uzun dirsek (R = 1,5D)', 14], d45: ['45° dirsek', 16], te: ['T, yandan geçiş', 60], vana: ['Küresel vana', 3], kelebek: ['Kelebek vana', 45], cek: ['Çekvalf (çalpara)', 100] };

/** Sayfa açılınca gelen hesap: olağan bir kabin hattı. Bütün alanlar düz yazıdır */
export const BASLANGIC = {
  pompa: 'Lowara ESHE 32-200/30 50Hz', ozelEgri: '', frekans: '50', sicaklik: '60', rakim: '0',
  seviye: '0.5', emisCap: '56.3', emisBoy: '1', emisMalzeme: 'paslanmaz', emisD90: '1', emisVana: '1', emisFiltre: '0',
  basmaCap: '44.3', basmaBoy: '6', basmaMalzeme: 'paslanmaz', basmaD90: '5', basmaD90u: '0', basmaD45: '0', basmaTe: '0', basmaVana: '1', basmaKelebek: '0', basmaCek: '0', filtre: '0', yukseklik: '1.5',
  kolCap: '29.7', kolBoy: '1.5', kolSayi: '2',
  nozzleSayi: '20', nozzleTur: 'katalog', nozzleDebi: '10', nozzleBasinc: '3', nozzleDelik: '2.5', nozzleCd: '0.9', hedef: '3'
};

/* ── Su ── */

export const yogunluk = (t) => (999.83952 + 16.945176 * t - 7.9870401e-3 * t ** 2 - 46.170461e-6 * t ** 3 + 105.56302e-9 * t ** 4 - 280.54253e-12 * t ** 5) / (1 + 16.87985e-3 * t);
/** Pa·s */
export const viskozite = (t) => 2.414e-5 * 10 ** (247.8 / (t + 273.15 - 140));
/** Pa */
export const buharBasinci = (t) => 133.322 * 10 ** (8.07131 - 1730.63 / (233.426 + t));
/** Pa, standart atmosfer */
export const havaBasinci = (rakim) => 101325 * (1 - 2.25577e-5 * rakim) ** 5.25588;

/* ── Kayıplar ── */

export function surtunme(re, bagil) {
  if (!(re > 0)) return 0;
  const colebrook = (r) => {
    let x = -2 * Math.log10(bagil / 3.7 + 5.74 / r ** 0.9); // Swamee-Jain ile başlar
    for (let i = 0; i < 30; i += 1) x = -2 * Math.log10(bagil / 3.7 + (2.51 * x) / r);
    return 1 / x ** 2;
  };
  if (re < 2300) return 64 / re;
  if (re > 4000) return colebrook(re);
  return 64 / 2300 + ((re - 2300) / 1700) * (colebrook(4000) - 64 / 2300);
}
export const alan = (mm) => (Math.PI / 4) * (mm / 1000) ** 2;
/** Crane fT: temiz çelikte tam türbülans */
export const fT = (mm) => 0.25 / Math.log10(0.0457 / mm / 3.7) ** 2;

/** Bir borunun kaybı, m. q m³/s · carpan: kollektörde 1/3 · ekK: giriş kaybı gibi doğrudan K */
function hatKaybi(q, { cap, boy, pur, parca = 0, ekK = 0, carpan = 1 }, su) {
  const v = q / alan(cap);
  const hiz = v ** 2 / (2 * G);
  const re = (su.ro * v * cap) / 1000 / su.mu;
  return { v, re, boru: surtunme(re, pur / cap) * (boy / (cap / 1000)) * hiz * carpan, baglanti: (parca * fT(cap) + ekK) * hiz };
}

/* ── Pompa eğrisi ── */

/** Fritsch-Carlson: noktalardan geçer, aralarında tepe uydurmaz. Aralık dışında null */
export function egriFonksiyonu(noktalar) {
  const n = noktalar.length;
  const x = noktalar.map((p) => p[0]);
  const y = noktalar.map((p) => p[1]);
  const d = x.slice(1).map((v, i) => (y[i + 1] - y[i]) / (v - x[i]));
  const m = x.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const a = x[i] - x[i - 1];
    const b = x[i + 1] - x[i];
    return (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]);
  });
  return (q) => {
    if (!(q >= x[0] - 1e-9 && q <= x[n - 1] + 1e-9)) return null;
    let i = 0;
    while (i < n - 2 && q > x[i + 1]) i += 1;
    const b = x[i + 1] - x[i];
    const t = Math.min(1, Math.max(0, (q - x[i]) / b));
    return y[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * b * t * (1 - t) ** 2 + y[i + 1] * t ** 2 * (3 - 2 * t) + m[i + 1] * b * t ** 2 * (t - 1);
  };
}

/** Elle yazılan eğri: her satır "debi basma" (m³/h ve m). @returns { egri } ya da { hata } */
export function egriOku(metin) {
  const satirlar = String(metin || '').split(/\n|;/).map((s) => s.trim()).filter(Boolean);
  const egri = satirlar.map((s) => s.split(/\s+/).map((v) => Number(v.replace(',', '.'))));
  if (egri.some((p) => p.length !== 2 || !p.every((v) => Number.isFinite(v) && v >= 0))) return { hata: 'Eğrinin her satırına debi ve basma yüksekliği yazın: 10 25,5' };
  egri.sort((a, b) => a[0] - b[0]);
  if (egri.length < 3) return { hata: 'Eğri için en az üç nokta yazın.' };
  if (egri.some((p, i) => i && p[0] === egri[i - 1][0])) return { hata: 'Aynı debi iki kez yazılmış.' };
  if (egri.at(-1)[1] >= egri[0][1]) return { hata: 'Debi arttıkça basma yüksekliği düşmeli.' };
  return { egri };
}

/** Pompanın istenen frekanstaki eğrileri */
export function frekansta(pompa, hz) {
  const r = hz / pompa.hz;
  const olcek = (l, us) => (l && l.length > 1 ? l.map(([q, v]) => [q * r, v * r ** us]) : null);
  return { egri: olcek(pompa.egri, 2), guc: olcek(pompa.guc, 3), npsh: olcek(pompa.npsh, 2), oran: r };
}

/* ── Girdiler ── */

const ADLAR = {
  frekans: 'Çalışma frekansı', sicaklik: 'Su sıcaklığı', rakim: 'Rakım', seviye: 'Tank su seviyesi', emisCap: 'Emiş iç çapı', emisBoy: 'Emiş uzunluğu', basmaCap: 'Basma iç çapı', basmaBoy: 'Basma uzunluğu', yukseklik: 'Nozzle yüksekliği',
  kolCap: 'Kollektör iç çapı', kolBoy: 'Kollektör uzunluğu', kolSayi: 'Kollektör sayısı', nozzleSayi: 'Nozzle sayısı', nozzleDebi: 'Nozzle debisi', nozzleBasinc: 'Nozzle katalog basıncı', nozzleDelik: 'Delik çapı', nozzleCd: 'Cd'
};
/** [en az, en çok]; dışındaki değer hesaba girmez, söylenir */
const SINIR = {
  frekans: [20, 70], sicaklik: [1, 99], rakim: [0, 4000], seviye: [-8, 20], emisCap: [5, 500], emisBoy: [0, 200], basmaCap: [5, 500], basmaBoy: [0, 1000], yukseklik: [-20, 50],
  kolCap: [5, 500], kolBoy: [0, 100], kolSayi: [1, 100], nozzleSayi: [1, 2000], nozzleDebi: [0.01, 2000], nozzleBasinc: [0.05, 200], nozzleDelik: [0.2, 60], nozzleCd: [0.3, 1]
};
const ADET = ['emisD90', 'emisVana', 'basmaD90', 'basmaD90u', 'basmaD45', 'basmaTe', 'basmaVana', 'basmaKelebek', 'basmaCek'];
const sayi = (v) => (v === undefined || v === null || String(v).trim() === '' ? NaN : Number(String(v).replace(',', '.')));

/** @returns { g: sayılar, hatalar: [yazı] } */
export function girdiler(k) {
  const g = {};
  const hatalar = [];
  const delik = k.nozzleTur === 'delik';
  for (const [a, [az, cok]] of Object.entries(SINIR)) {
    if ((delik && (a === 'nozzleDebi' || a === 'nozzleBasinc')) || (!delik && (a === 'nozzleDelik' || a === 'nozzleCd'))) continue;
    g[a] = sayi(k[a]);
    if (Number.isNaN(g[a])) hatalar.push(`${ADLAR[a]} yazılmamış.`);
    else if (g[a] < az || g[a] > cok) hatalar.push(`${ADLAR[a]} ${String(az).replace('.', ',')} ile ${cok} arasında olmalı.`);
  }
  for (const a of [...ADET, 'emisFiltre', 'filtre']) { // boş bırakılan yok sayılır
    g[a] = Number.isNaN(sayi(k[a])) ? 0 : sayi(k[a]);
    if (g[a] < 0) hatalar.push('Bağlantı sayısı ve filtre kaybı eksi olamaz.');
  }
  g.delik = delik;
  g.emisPur = (MALZEME[k.emisMalzeme] || MALZEME.paslanmaz)[1];
  g.basmaPur = (MALZEME[k.basmaMalzeme] || MALZEME.paslanmaz)[1];
  const hedef = sayi(k.hedef);
  g.hedef = hedef > 0 ? hedef : null;
  return { g, hatalar: [...new Set(hatalar)] };
}

/* ── Hat ── */

/** Hattın q (m³/h) debide istediği: bütün yükseklikler m */
export function hat(g, qSaat) {
  const q = qSaat / 3600;
  const su = { ro: yogunluk(g.sicaklik), mu: viskozite(g.sicaklik) };
  const bar = 1e5 / (su.ro * G); // 1 barın m karşılığı
  const emis = hatKaybi(q, { cap: g.emisCap, boy: g.emisBoy, pur: g.emisPur, parca: g.emisD90 * PARCA.d90[1] + g.emisVana * PARCA.vana[1], ekK: 0.5 }, su);
  const basma = hatKaybi(q, {
    cap: g.basmaCap, boy: g.basmaBoy, pur: g.basmaPur,
    parca: g.basmaD90 * PARCA.d90[1] + g.basmaD90u * PARCA.d90u[1] + g.basmaD45 * PARCA.d45[1] + g.basmaTe * PARCA.te[1] + g.basmaVana * PARCA.vana[1] + g.basmaKelebek * PARCA.kelebek[1] + g.basmaCek * PARCA.cek[1]
  }, su);
  // Kollektöre giriş: ana borudan yandan ayrılır (T)
  const kol = hatKaybi(q / g.kolSayi, { cap: g.kolCap, boy: g.kolBoy, pur: g.basmaPur, parca: PARCA.te[1], carpan: 1 / 3 }, su);
  const qn = q / g.nozzleSayi;
  const pNozzle = g.delik
    ? (su.ro / 2) * (qn / (g.nozzleCd * alan(g.nozzleDelik))) ** 2
    : g.nozzleBasinc * 1e5 * (qn / (g.nozzleDebi / 60000)) ** 2 * (su.ro / 1000);
  const akis = q > 0 ? 1 : 0;
  const s = {
    q: qSaat, su, bar, emis, basma, kol, statik: g.yukseklik - g.seviye, pNozzle: pNozzle / 1e5,
    hEmis: emis.boru + emis.baglanti + g.emisFiltre * bar * akis, hBasma: basma.boru + basma.baglanti, hKol: kol.boru + kol.baglanti, hFiltre: g.filtre * bar * akis, hNozzle: pNozzle / (su.ro * G)
  };
  s.toplam = s.statik + s.hEmis + s.hBasma + s.hKol + s.hFiltre + s.hNozzle;
  return s;
}

/* ── Çözüm ── */

/** @param pompa { hz, egri, guc, npsh, kW, tMax } ·
    @returns { durum: 'tamam' | 'yetmez' (hiç akmaz) | 'tasar' (eğrinin sağından taşar) | 'az' (eğrinin solunda kalır), nokta… } */
export function coz(g, pompa) {
  const f = frekansta(pompa, g.frekans);
  const H = egriFonksiyonu(f.egri);
  const qMin = f.egri[0][0];
  const qMax = f.egri.at(-1)[0];
  const fark = (q) => H(q) - hat(g, q).toplam;
  const sonuc = { f, H, qMin, qMax };
  if (fark(qMax) > 0) return { ...sonuc, durum: 'tasar', sinir: hat(g, qMax) };
  // Sağdan sola aranır: eğri sola doğru düşüyorsa kesişim ikidir, kararlı olan sağdakidir
  const ADIM = 400;
  let sag = qMax;
  let sol = null;
  for (let i = 1; i <= ADIM; i += 1) {
    const q = qMax - ((qMax - qMin) * i) / ADIM;
    if (fark(q) >= 0) { sol = q; break; }
    sag = q;
  }
  if (sol === null) return { ...sonuc, durum: qMin > 0 && hat(g, 0).toplam < H(qMin) ? 'az' : 'yetmez' };
  for (let i = 0; i < 60; i += 1) { const orta = (sol + sag) / 2; if (fark(orta) >= 0) sol = orta; else sag = orta; }
  const q = (sol + sag) / 2;
  const h = hat(g, q);
  const { ro } = h.su;
  const p = h.pNozzle * 1e5;
  const cikis = Math.sqrt((2 * p) / ro);
  // Güç ve NPSH eğrisi basma eğrisinden biraz önce bitebilir (grafikten okunur): %3'e kadar son değer, ötesi bilinmiyor
  const deger = (l) => (l ? egriFonksiyonu(l)(q > l.at(-1)[0] && q <= l.at(-1)[0] * 1.03 ? l.at(-1)[0] : q) : null);
  const guc20 = deger(f.guc);
  const mil = guc20 === null ? null : (guc20 * ro) / 998.2; // katalog gücü 20 °C su içindir
  const hidrolik = (ro * G * (q / 3600) * h.toplam) / 1000;
  const npshVar = (havaBasinci(g.rakim) - buharBasinci(g.sicaklik)) / (ro * G) + g.seviye - h.hEmis;
  return {
    ...sonuc, durum: 'tamam', q, h, basma: h.toplam, nozzleBasinc: h.pNozzle, nozzleDebi: (q * 1000) / 60 / g.nozzleSayi, cikis, kuvvet: ro * (q / 3600) * cikis,
    manometre: (ro * G * (h.toplam + g.seviye - h.hEmis) - (ro * h.basma.v ** 2) / 2) / 1e5,
    hidrolik, mil, verim: mil ? hidrolik / mil : null, npshVar, npshGerek: deger(f.npsh)
  };
}

/** Hedef basıncı sağlamak için hattın istediği: { q, H } */
export function gereken(g) {
  if (!g.hedef) return null;
  const ro = yogunluk(g.sicaklik);
  const qn = g.delik ? g.nozzleCd * alan(g.nozzleDelik) * Math.sqrt((2 * g.hedef * 1e5) / ro) : (g.nozzleDebi / 60000) * Math.sqrt((g.hedef / g.nozzleBasinc) * (1000 / ro));
  const q = qn * g.nozzleSayi * 3600;
  return { q, H: hat(g, q).toplam };
}

/** Katalog tablosu 0'dan sonra ilk önerilen debiyle başlar; arası grafikte kesiklidir, sürekli çalışma önerilmez */
const solda = (pompa, s) => !!pompa.kaynak && s.q < s.f.egri[1][0] * 0.98;

/** Uyarılar: { ne: 'hata' | 'uyari', yazi }. Hız sınırları yaygın tasarım kuralıdır, kesin sınır değildir */
export function uyarilar(g, pompa, s, dil = 'tr') {
  const u = [];
  const c = secici(dil);
  const n = sayici(dil);
  const ek = (ne, tr, en, de) => u.push({ ne, yazi: c(tr, en, de) });
  if (pompa.tMax && g.sicaklik > pompa.tMax) ek('hata', `Pompa en çok ${pompa.tMax} °C için; su ${n(g.sicaklik, 0)} °C.`, `Pump is rated for max. ${pompa.tMax} °C; the water is ${n(g.sicaklik, 0)} °C.`, `Pumpe ist für max. ${pompa.tMax} °C zugelassen; das Wasser hat ${n(g.sicaklik, 0)} °C.`);
  if (g.frekans > pompa.hz * 1.001) ek('uyari', `Pompa ${pompa.hz} Hz için; ${n(g.frekans, 0)} Hz'te motor gücü ve mekanik dayanım üreticiye sorulmalı.`, `Pump is rated for ${pompa.hz} Hz; motor power and mechanical limits at ${n(g.frekans, 0)} Hz must be confirmed by the manufacturer.`, `Pumpe ist für ${pompa.hz} Hz ausgelegt; Motorleistung und mechanische Grenzen bei ${n(g.frekans, 0)} Hz beim Hersteller klären.`);
  if (s.durum !== 'tamam') return u;
  const [npshVar, npshGerek] = [n(s.npshVar), s.npshGerek === null ? '' : n(s.npshGerek)];
  if (s.npshVar <= 0) ek('hata', 'Emişte su kaynar: pompa su çekemez. Sıcaklığı düşürün, tankı yükseltin ya da emişi rahatlatın.', 'Water boils at the suction: the pump cannot draw. Lower the temperature, raise the tank or reduce suction losses.', 'Wasser siedet in der Saugleitung: die Pumpe kann nicht ansaugen. Temperatur senken, Tank höher setzen oder Saugverluste verringern.');
  else if (s.npshGerek !== null && s.npshVar < s.npshGerek) ek('hata', `Kavitasyon olur: emişte ${npshVar} m var, pompa ${npshGerek} m istiyor.`, `Cavitation: ${npshVar} m NPSH available, the pump requires ${npshGerek} m.`, `Kavitation: ${npshVar} m NPSH vorhanden, die Pumpe benötigt ${npshGerek} m.`);
  else if (s.npshGerek !== null && s.npshVar < s.npshGerek + 1) ek('uyari', `Emiş payı dar: ${npshVar} m var, pompa ${npshGerek} m istiyor. En az 1 m pay bırakın.`, `Small NPSH margin: ${npshVar} m available, ${npshGerek} m required. Keep at least 1 m margin.`, `Geringe NPSH-Reserve: ${npshVar} m vorhanden, ${npshGerek} m erforderlich. Mindestens 1 m Reserve vorsehen.`);
  else if (s.npshGerek === null && s.npshVar < 4) ek('uyari', `Emişte kalan ${npshVar} m. Bu pompanın NPSH değeri elde yok, katalogdan karşılaştırın.`, `${npshVar} m NPSH available. The required NPSH of this pump is not on file; compare with the catalogue.`, `${npshVar} m NPSH vorhanden. Der NPSH-Wert dieser Pumpe liegt nicht vor; mit dem Katalog vergleichen.`);
  if (s.h.emis.v > 2) ek('uyari', `Emiş hızı ${n(s.h.emis.v)} m/s. Genelde 1,5 m/s altı istenir, emiş borusunu büyütün.`, `Suction velocity ${n(s.h.emis.v)} m/s. Usually below 1.5 m/s is recommended; enlarge the suction pipe.`, `Sauggeschwindigkeit ${n(s.h.emis.v)} m/s. Üblich sind unter 1,5 m/s; Saugleitung vergrößern.`);
  if (s.h.basma.v > 3.5) ek('uyari', `Basma hızı ${n(s.h.basma.v)} m/s. Genelde 3 m/s altı istenir, boruyu büyütmek basınç kazandırır.`, `Discharge velocity ${n(s.h.basma.v)} m/s. Usually below 3 m/s is recommended; a larger pipe gains pressure.`, `Druckleitungsgeschwindigkeit ${n(s.h.basma.v)} m/s. Üblich sind unter 3 m/s; ein größeres Rohr bringt mehr Druck.`);
  if (s.h.kol.v > 3.5) ek('uyari', `Kollektör girişinde hız ${n(s.h.kol.v)} m/s: baştaki ve sondaki nozzle farklı basar. Çapı ya da kollektör sayısını artırın.`, `Manifold inlet velocity ${n(s.h.kol.v)} m/s: first and last nozzles spray differently. Increase the diameter or number of manifolds.`, `Geschwindigkeit am Verteilereintritt ${n(s.h.kol.v)} m/s: erste und letzte Düse sprühen unterschiedlich. Durchmesser oder Anzahl der Verteiler erhöhen.`);
  if (s.mil && pompa.kW && s.mil > pompa.kW) {
    // Üretici bazı pompaları eğrinin sağ ucunda etiket gücünün üstünde yayımlar: kendi hızında yasak değil, bilinmesi gerekir
    const kendi = g.frekans <= pompa.hz * 1.001;
    const [mil, kw] = [n(s.mil, 2), n(pompa.kW, 2)];
    ek(kendi ? 'uyari' : 'hata', `Motor zorlanır: ${mil} kW gerekiyor, motor ${kw} kW.${kendi ? ' Katalog bu debiyi veriyor, sürekli çalışma için üreticiye sorun.' : ''}`, `Motor overload: ${mil} kW required, motor ${kw} kW.${kendi ? ' The catalogue lists this flow; ask the manufacturer about continuous duty.' : ''}`, `Motorüberlast: ${mil} kW erforderlich, Motor ${kw} kW.${kendi ? ' Der Katalog führt diesen Förderstrom; Dauerbetrieb beim Hersteller klären.' : ''}`);
  }
  if (s.q > s.qMax * 0.95) ek('uyari', 'Pompa eğrisinin sağ ucunda çalışıyor. Daha büyük debili pompa ya da daha az nozzle düşünün.', 'The pump runs at the right end of its curve. Consider a pump with higher flow or fewer nozzles.', 'Die Pumpe läuft am rechten Ende der Kennlinie. Pumpe mit größerem Förderstrom oder weniger Düsen vorsehen.');
  if (solda(pompa, s)) ek('uyari', `Pompa bu hatta büyük: ${n(s.q)} m³/h, önerilen en az ${n(s.f.egri[1][0])} m³/h. Sürekli çalışırsa ısınır ve yıpranır; daha küçük debili pompa seçin.`, `Pump is oversized: ${n(s.q)} m³/h, recommended minimum ${n(s.f.egri[1][0])} m³/h. It overheats and wears in continuous duty; choose a smaller pump.`, `Pumpe ist überdimensioniert: ${n(s.q)} m³/h, empfohlenes Minimum ${n(s.f.egri[1][0])} m³/h. Im Dauerbetrieb Erwärmung und Verschleiß; kleinere Pumpe wählen.`);
  if (g.hedef && s.nozzleBasinc < g.hedef) ek('uyari', `Hedef ${n(g.hedef)} bar, nozzle'da ${n(s.nozzleBasinc, 2)} bar var.`, `Target ${n(g.hedef)} bar, available at the nozzle ${n(s.nozzleBasinc, 2)} bar.`, `Zielwert ${n(g.hedef)} bar, an der Düse vorhanden ${n(s.nozzleBasinc, 2)} bar.`);
  return u;
}

/** Bu hatta bütün pompalar. Hedefi tutan ve emişi yeterli olanlar önce; aralarında motoru zorlanan ve önerilen debinin altında kalan arkada, sonra küçük motordan büyüğe.
    not: listede görünen kısa açıklama */
export function karsilastir(g, pompalar) {
  return pompalar.map((pompa) => {
    const s = coz(g, pompa);
    if (s.durum !== 'tamam') return null;
    const engel = uyarilar({ ...g, hedef: null }, pompa, s).some((u) => u.ne === 'hata');
    const not = engel ? 'Emiş, sıcaklık ya da motor uygun değil' : solda(pompa, s) ? 'bu hatta büyük' : s.mil > pompa.kW ? 'motor sınırda' : '';
    return { pompa, s, uygun: !engel && (!g.hedef || s.nozzleBasinc >= g.hedef), engel, not };
  }).filter(Boolean).sort((a, b) => (b.uygun - a.uygun) || (a.engel - b.engel) || (a.uygun ? !!a.not - !!b.not : 0) || (a.uygun ? a.pompa.kW - b.pompa.kW || a.s.nozzleBasinc - b.s.nozzleBasinc : b.s.nozzleBasinc - a.s.nozzleBasinc));
}
