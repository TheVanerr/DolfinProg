/* Isıtma ve enerji hesabı: yıkama makinesinin tankları elektrikli rezistansla ısıtılır. Tarayıcıya bağlı değildir.

   1. Isı sığası: C = su·4,18 + tank sacı·0,5 (kJ/K). Tank dikdörtgen sayılır (boy = 1,5 × en), yüksekliği su yüksekliğidir, sac 3 mm.
   2. Açık su yüzeyi, W/m²: buharlaşma 108·(p(T) − 0,5·p(ortam)) (p kPa, doymuş buhar) + ışıma 0,95·σ·(T⁴ − To⁴) + taşınım 5·(T − To).
      108 ve 5, Engineering ToolBox "Heat Loss from Open Water Tanks" tablosuna oturtuldu (43-99 °C, durgun hava); ABD Enerji Bakanlığı Steam Tip Sheet 19 ile
      karşılaştırıldı (test/isihesap.test.js). Üstünden hava geçerse kayıp iki katını aşabilir. Kapalı yüzey yalıtımsız sac gibi alınır.
   3. Yalıtımsız duvar: yukarıdaki ışıma + taşınım. Yalıtımlı duvar: U = 1,3 / (kalınlık/λ + 0,10); 1,3 ısı köprüleri içindir, aynı tablonun yalıtımlı sütunlarına uyar.
   4. Isınma süresi: C·dT/dt = P − kayıp(T), sıcaklık boyunca toplanır. Gereken güç, istenen sürede ısıtan P'dir (ikiye bölerek bulunur).
   5. Çalışırken: tank kayıpları + parça + eklenen su + kabin yüzeyi + buhar emiş fanı. Parça girdiği tankın sıcaklığına çıkar (güvenli taraf), sonraki
      tankta yalnız sıcaklık artıyorsa ısı alır. Kabin, emiş ve eklenen su tanklara eşit bölünür; kabin en sıcak tankın sıcaklığında sayılır.
      Emilen hava emiş sıcaklığında doymuştur (güvenli taraf). Pompanın suya verdiği ısı sayılmaz (güvenli taraf).
   6. Tank gücü = (ısınma ve çalışma ihtiyacının büyüğü) × (1 + yedek).
   7. Gün: gece tanklar kapalı ve ısıtmasız soğur, sabah yeniden ısınır, sonra çalışma süresince 5'teki güç çekilir. */

import { sayici, secici } from './dil.js';

const CP = 4.18;
const SAC = 7.9 * 3; // kg/m², 3 mm
const CP_SAC = 0.5;
const SIGMA = 5.67e-8;
/** W/mK */
export const YALITIM = { tas: 0.045, pu: 0.03 };
/** Özgül ısı, kJ/kgK */
export const MALZEME = { celik: 0.49, paslanmaz: 0.5, dokum: 0.5, aluminyum: 0.9, pirinc: 0.38 };
export const TANK_EN = 4;
/** Başlangıç: tek tanklı KBN, 2 × 8,25 kW */
export const BASLANGIC = {
  tank: '1', hacim1: '450', sicak1: '60', guc1: '16.5', hacim2: '450', sicak2: '50', guc2: '', hacim3: '450', sicak3: '50', guc3: '', hacim4: '450', sicak4: '50', guc4: '',
  yukseklik: '500', soguk: '15', ortam: '20', sure: '1.5', yedek: '10', yuzey: 'kapali', yalitim: 'tas', kalinlik: '0', kabin: '8', kabinKalinlik: '0',
  parca: '300', malzeme: 'celik', parcaSicak: '20', ekSu: '10', emis: '0', emisSicak: '40', saat: '8', gun: '250', diger: '5', fiyat: '', para: 'TL', gerilim: '400'
};

/** [ad, en az, en çok] */
export const ALANLAR = {
  yukseklik: ['Su yüksekliği', 50, 3000], soguk: ['Soğuk su sıcaklığı', 1, 60], ortam: ['Ortam sıcaklığı', -10, 50], sure: ['Isınma süresi', 0.1, 48], yedek: ['Yedek güç', 0, 100],
  kalinlik: ['Tank yalıtımı', 0, 300], kabin: ['Kabin yüzeyi', 0, 500], kabinKalinlik: ['Kabin yalıtımı', 0, 300], parca: ['Parça ağırlığı', 0, 50000], parcaSicak: ['Parçanın giriş sıcaklığı', -20, 90],
  ekSu: ['Eklenen su', 0, 10000], emis: ['Buhar emiş debisi', 0, 50000], emisSicak: ['Emilen havanın sıcaklığı', 0, 95], saat: ['Günlük çalışma', 0.5, 24], gun: ['Yılda çalışma günü', 1, 366], diger: ['Diğer elektrik', 0, 1000], gerilim: ['Gerilim', 100, 1000]
};

export function girdiler(k) {
  const g = { yuzey: k.yuzey === 'acik' ? 'acik' : 'kapali', yalitim: YALITIM[k.yalitim] ? k.yalitim : 'tas', malzeme: MALZEME[k.malzeme] ? k.malzeme : 'celik', para: ['TL', 'EUR', 'USD'].includes(k.para) ? k.para : 'TL' };
  const hatalar = [];
  const oku = (alan, ad, az, cok, bos) => {
    const m = String(k[alan] ?? '').trim();
    if (m === '' && bos) return null;
    const v = m === '' ? NaN : Number(m.replace(',', '.'));
    if (m === '') hatalar.push(`${ad} yazılmamış.`);
    else if (!(v >= az && v <= cok)) hatalar.push(`${ad} ${String(az).replace('.', ',')} ile ${cok} arasında bir sayı olmalı.`);
    return v;
  };
  const sayi = Math.min(TANK_EN, Math.max(1, Math.round(Number(k.tank)) || 1));
  g.tanklar = Array.from({ length: sayi }, (_, i) => { const n = i + 1; return { hacim: oku(`hacim${n}`, `Tank ${n} hacmi`, 5, 50000), sicak: oku(`sicak${n}`, `Tank ${n} sıcaklığı`, 20, 95), guc: oku(`guc${n}`, `Tank ${n} rezistansı`, 0.1, 2000, true) }; });
  for (const [a, [ad, az, cok]] of Object.entries(ALANLAR)) g[a] = oku(a, ad, az, cok);
  g.fiyat = oku('fiyat', 'Elektrik fiyatı', 0, 100000, true);
  if (!hatalar.length) {
    const soguk = g.tanklar.findIndex((t) => t.sicak <= Math.max(g.soguk, g.ortam));
    if (soguk >= 0) hatalar.push(`Tank ${soguk + 1} sıcaklığı, soğuk su ve ortam sıcaklığından yüksek olmalı.`);
    if (g.emis > 0 && g.emisSicak > Math.max(...g.tanklar.map((t) => t.sicak))) hatalar.push('Emilen havanın sıcaklığı en sıcak tanktan yüksek olamaz.');
  }
  return { g, hatalar };
}

/** Doymuş buhar basıncı, kPa (Magnus) */
export const buhar = (t) => 0.6112 * Math.exp((17.62 * t) / (243.12 + t));
const kuru = (t, o) => (t <= o ? 0 : 0.95 * SIGMA * ((t + 273.15) ** 4 - (o + 273.15) ** 4) + 5 * (t - o));
/** Açık su yüzeyi, W/m² */
export const yuzeyKaybi = (t, o) => Math.max(0, 108 * (buhar(t) - 0.5 * buhar(o))) + kuru(t, o);
/** Duvar, W/m²; kalınlık mm */
export const duvarKaybi = (t, o, mm, lamda) => (mm > 0 ? Math.min(kuru(t, o), (1.3 * Math.max(0, t - o)) / (mm / 1000 / lamda + 0.1)) : kuru(t, o));
/** Nemli hava entalpisi, kJ/kg kuru hava; kütle kuru hava kg/m³ */
function nemli(t, nem) {
  const p = nem * buhar(t);
  const x = (0.622 * p) / (101.325 - p);
  return { i: 1.006 * t + x * (2501 + 1.86 * t), kutle: (101.325 - p) / (0.287 * (t + 273.15)) };
}

const ADIM = 80;
/** Sıcaklık boyunca toplama: C (kJ/K), net(T) kW → saat; net artı değilse o sıcaklığa varılmaz (null) */
function sureTopla(C, bas, son, net) {
  if (son <= bas) return 0;
  const d = (son - bas) / ADIM;
  let t = 0;
  for (let i = 0; i < ADIM; i += 1) { const p = net(bas + (i + 0.5) * d); if (p <= 0) return null; t += (C * d) / p; }
  return net(son) > 0 ? t / 3600 : null;
}

function tankKur(t, g) {
  const alan = t.hacim / g.yukseklik; // L/mm = m²
  const en = Math.sqrt(alan / 1.5);
  const duvar = 5 * en * (g.yukseklik / 1000) + alan;
  const C = t.hacim * CP + (duvar + alan) * SAC * CP_SAC;
  const duvarKW = (T) => (duvar * duvarKaybi(T, g.ortam, g.kalinlik, YALITIM[g.yalitim])) / 1000;
  const yuzeyKW = (T) => (alan * (g.yuzey === 'acik' ? yuzeyKaybi(T, g.ortam) : kuru(T, g.ortam))) / 1000;
  const kayip = (T) => duvarKW(T) + yuzeyKW(T);
  const isinma = (P, bas = g.soguk) => sureTopla(C, bas, t.sicak, (T) => P - kayip(T));
  let [az, cok] = [kayip(t.sicak), kayip(t.sicak) + (C * (t.sicak - g.soguk)) / 3600 / g.sure + 1];
  for (let i = 0; i < 60; i += 1) { const p = (az + cok) / 2; const s = isinma(p); if (s === null || s > g.sure) az = p; else cok = p; }
  return { alan, duvar, C, duvarKW, yuzeyKW, kayip, isinma, isinmaGucu: cok };
}

export function hesapla(g) {
  const n = g.tanklar.length;
  const enSicak = Math.max(...g.tanklar.map((t) => t.sicak));
  const kabinKW = (g.kabin * duvarKaybi(enSicak, g.ortam, g.kabinKalinlik, YALITIM[g.yalitim])) / 1000;
  const [giren, cikan] = [nemli(g.ortam, 0.5), nemli(g.emisSicak, 1)];
  const emisKW = Math.max(0, (g.emis / 3600) * cikan.kutle * (cikan.i - giren.i));
  let parcaT = g.parcaSicak;
  const tanklar = g.tanklar.map((t) => {
    const k = tankKur(t, g);
    const parcaKW = (g.parca * MALZEME[g.malzeme] * Math.max(0, t.sicak - parcaT)) / 3600;
    parcaT = t.sicak;
    const suKW = ((g.ekSu / n) * CP * (t.sicak - g.soguk)) / 3600;
    const [duvarKW, yuzeyKW] = [k.duvarKW(t.sicak), k.yuzeyKW(t.sicak)];
    const calisma = duvarKW + yuzeyKW + parcaKW + suKW + (kabinKW + emisKW) / n;
    const gereken = Math.max(k.isinmaGucu, calisma) * (1 + g.yedek / 100);
    const guc = t.guc ?? gereken;
    const ilk = k.isinma(guc);
    return { ...t, ...k, duvarKW, yuzeyKW, parcaKW, suKW, calisma, gereken, kullanilan: guc, ilk, yeter: ilk !== null && guc >= calisma };
  });
  const topla = (f) => tanklar.reduce((a, t) => a + f(t), 0);
  const isinir = tanklar.every((t) => t.ilk !== null);
  // Gece soğuması: süre sabahki ısınmaya bağlıdır, birkaç turda oturur
  const sogu = (t, saat) => { let T = t.sicak; const adim = saat / 200; for (let i = 0; i < 200; i += 1) T = Math.max(g.ortam, T - (t.kayip(T) * 3600 * adim) / t.C); return T; };
  let sabahSure = 0;
  let sabah = tanklar.map((t) => t.sicak);
  if (isinir) for (let i = 0; i < 6; i += 1) { const gece = Math.max(0, 24 - g.saat - sabahSure); sabah = tanklar.map((t) => sogu(t, gece)); sabahSure = Math.max(...tanklar.map((t, j) => t.isinma(t.kullanilan, sabah[j]))); }
  const calisma = topla((t) => t.calisma);
  const kabinSac = g.saat < 24 ? (g.kabin * SAC * CP_SAC * (enSicak - g.ortam)) / 3600 : 0;
  const sabahEnerji = isinir ? tanklar.reduce((a, t, j) => a + t.kullanilan * t.isinma(t.kullanilan, sabah[j]), 0) + kabinSac : null;
  const [calismaEnerji, digerEnerji] = [calisma * g.saat, g.diger * g.saat];
  const gunluk = isinir ? sabahEnerji + calismaEnerji + digerEnerji : null;
  const kullanilan = topla((t) => t.kullanilan);
  return {
    tanklar, gereken: topla((t) => t.gereken), kullanilan, calisma, isinir, yeter: tanklar.every((t) => t.yeter), ilk: isinir ? Math.max(...tanklar.map((t) => t.ilk)) : null,
    ilkEnerji: isinir ? topla((t) => t.kullanilan * t.ilk) : null, sabah, sabahSure, sabahEnerji, calismaEnerji, digerEnerji, gunluk, yillik: gunluk === null ? null : gunluk * g.gun,
    maliyet: gunluk === null || g.fiyat === null ? null : gunluk * g.fiyat, akim: ((kullanilan + g.diger) * 1000) / (Math.sqrt(3) * g.gerilim),
    kayiplar: [['yuzey', topla((t) => t.yuzeyKW)], ['duvar', topla((t) => t.duvarKW)], ['kabin', kabinKW], ['parca', topla((t) => t.parcaKW)], ['su', topla((t) => t.suKW)], ['emis', emisKW]].map(([kimlik, kw]) => ({ kimlik, kw, oran: calisma ? kw / calisma : 0 }))
  };
}

/** En yavaş tankın ısınma eğrisi: [saat, °C] */
export function isinmaEgrisi(g, r) {
  const sira = r.tanklar.reduce((e, t, i) => ((t.ilk ?? Infinity) > (r.tanklar[e].ilk ?? Infinity) ? i : e), 0);
  const t = r.tanklar[sira];
  const en = t.ilk === null ? Math.max(4, g.sure * 2) : Math.max(t.ilk * 1.15, g.sure);
  const l = [[0, g.soguk]];
  let T = g.soguk;
  for (let i = 1; i <= 240; i += 1) { T = Math.min(t.sicak, T + ((t.kullanilan - t.kayip(T)) * en * 3600) / 240 / t.C); if (i % 3 === 0) l.push([(en * i) / 240, T]); }
  return { sira, en, noktalar: l, hedef: t.sicak };
}

/** Tek bir şey değişse günlük tüketim ne olur? */
export function denemeler(g, dil = 'tr') {
  const c = secici(dil);
  const n = sayici(dil);
  const l = [];
  if (g.yuzey === 'acik') l.push([c('Tankların üstü kapatılırsa', 'Cover the tanks', 'Tanks abdecken'), { yuzey: 'kapali' }]);
  if (g.kalinlik < 50) l.push([c('Tanklara 50 mm yalıtım', '50 mm insulation on tanks', '50 mm Dämmung an den Tanks'), { kalinlik: 50 }]);
  if (g.kabin > 0 && g.kabinKalinlik < 50) l.push([c('Kabine 50 mm yalıtım', '50 mm insulation on cabin', '50 mm Dämmung an der Kabine'), { kabinKalinlik: 50 }]);
  if (g.tanklar.every((t) => t.sicak - 10 > Math.max(g.soguk, g.ortam, g.emis > 0 ? g.emisSicak - 1 : 0))) l.push([c('Sıcaklık 10 °C düşürülürse', 'Temperature 10 °C lower', 'Temperatur 10 °C niedriger'), { tanklar: g.tanklar.map((t) => ({ ...t, sicak: t.sicak - 10 })) }]);
  if (g.emis > 0) l.push([c(`Buhar emişi yarıya inerse (${n(g.emis / 2, 0)} m³/h)`, `Exhaust flow halved (${n(g.emis / 2, 0)} m³/h)`, `Abluft halbiert (${n(g.emis / 2, 0)} m³/h)`), { emis: g.emis / 2 }]);
  const once = hesapla(g);
  // Rezistans aynı kalır: fark yalnız değişen şeyden gelsin
  return l.map(([ad, ek]) => { const r = hesapla({ ...g, ...ek, tanklar: (ek.tanklar || g.tanklar).map((t, i) => ({ ...t, guc: once.tanklar[i].kullanilan })) }); return { ad, gunluk: r.gunluk, fark: r.gunluk === null || once.gunluk === null ? null : r.gunluk - once.gunluk }; });
}

/** 1,53 saat → "1 sa 32 dk" */
export function sureYaz(saat, dil = 'tr') {
  if (saat === null || !Number.isFinite(saat)) return '–';
  const dk = Math.round(saat * 60);
  const [s, d] = [Math.floor(dk / 60), dk % 60];
  const [S, D] = [secici(dil)('sa', 'h', 'h'), secici(dil)('dk', 'min', 'min')];
  return s ? `${s} ${S}${d ? ` ${d} ${D}` : ''}` : `${d} ${D}`;
}

/** Ekranda ve raporda aynı uyarılar */
export function uyarilar(g, r, dil = 'tr') {
  const c = secici(dil);
  const n = sayici(dil);
  const l = [];
  const ek = (ne, tr, en, de) => l.push({ ne, yazi: c(tr, en, de) });
  r.tanklar.forEach((t, i) => {
    const no = i + 1;
    if (t.guc === null) return;
    if (t.ilk === null) ek('hata', `Tank ${no}: ${n(t.guc)} kW ile su ${n(t.sicak, 0)} °C’ye çıkmaz, kayıplar gücü geçiyor. En az ${n(t.gereken)} kW gerekir.`, `Tank ${no}: with ${n(t.guc)} kW the water never reaches ${n(t.sicak, 0)} °C because losses exceed the power. At least ${n(t.gereken)} kW is needed.`, `Tank ${no}: mit ${n(t.guc)} kW werden ${n(t.sicak, 0)} °C nie erreicht, die Verluste sind größer als die Leistung. Mindestens ${n(t.gereken)} kW nötig.`);
    else if (!t.yeter) ek('hata', `Tank ${no}: çalışırken ${n(t.calisma)} kW gerekiyor, rezistans ${n(t.guc)} kW. Su soğur.`, `Tank ${no}: ${n(t.calisma)} kW is needed during operation, the heater has ${n(t.guc)} kW. The water will cool down.`, `Tank ${no}: im Betrieb werden ${n(t.calisma)} kW benötigt, der Heizstab hat ${n(t.guc)} kW. Das Wasser kühlt ab.`);
    else if (t.ilk > g.sure * 1.02) ek('uyari', `Tank ${no} istediğiniz sürede ısınmaz: ${sureYaz(t.ilk)} sürer, istenen ${sureYaz(g.sure)}.`, `Tank ${no} does not heat up in the desired time: it takes ${sureYaz(t.ilk, 'en')}, desired ${sureYaz(g.sure, 'en')}.`, `Tank ${no} wird nicht in der gewünschten Zeit warm: Dauer ${sureYaz(t.ilk, 'de')}, gewünscht ${sureYaz(g.sure, 'de')}.`);
  });
  const oran = (k) => r.kayiplar.find((x) => x.kimlik === k);
  if (g.yuzey === 'acik') ek('uyari', `Açık su yüzeyinden ${n(oran('yuzey').kw)} kW kaçıyor. Üstünden hava geçerse bu iki katını aşabilir; kapak kaybı çok azaltır.`, `${n(oran('yuzey').kw)} kW is lost from the open water surface. Air movement can more than double this; a cover reduces it greatly.`, `Über die offene Wasserfläche gehen ${n(oran('yuzey').kw)} kW verloren. Luftbewegung kann dies mehr als verdoppeln; eine Abdeckung senkt den Verlust stark.`);
  if (oran('emis').oran > 0.3) ek('uyari', `Isının %${n(oran('emis').oran * 100, 0)}’i buhar emişiyle atılıyor. Debiyi gerektiği kadar kısın ya da fanı yalnız kapak açılırken çalıştırın.`, `${n(oran('emis').oran * 100, 0)} % of the heat leaves with the exhaust air. Reduce the flow to what is needed or run the fan only before opening the door.`, `${n(oran('emis').oran * 100, 0)} % der Wärme gehen mit der Abluft verloren. Volumenstrom auf das Nötige senken oder den Ventilator nur vor dem Öffnen der Tür betreiben.`);
  if (r.isinir && r.sabahSure > 0) { const T = Math.min(...r.sabah); ek('bilgi', `Gece su yaklaşık ${n(T, 0)} °C’ye düşer. Vardiyadan ${sureYaz(r.sabahSure)} önce ısıtmayı başlatın.`, `Overnight the water cools to about ${n(T, 0)} °C. Start heating ${sureYaz(r.sabahSure, 'en')} before the shift.`, `Über Nacht kühlt das Wasser auf etwa ${n(T, 0)} °C ab. Heizung ${sureYaz(r.sabahSure, 'de')} vor Schichtbeginn einschalten.`); }
  if (g.fiyat === null) ek('bilgi', 'Maliyet için elektrik birim fiyatı yazılmamış.', 'No electricity price was entered, so no cost is shown.', 'Kein Strompreis eingegeben, daher keine Kostenangabe.');
  const sira = { hata: 0, uyari: 1, bilgi: 2 };
  return l.sort((a, b) => sira[a.ne] - sira[b.ne]);
}
