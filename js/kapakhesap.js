/* Pnömatik kapak hesabı: yukarı kaldırılarak açılan kapak, iki yanında (ya da daha çok) çift etkili silindir. Tarayıcıya bağlı değildir.

   1. Kaldırılan net ağırlık: W = (kapak − karşı ağırlık)·g. Sürtünme Fs = kapak ağırlığının yüzdesi (ray, makara, conta).
      İvme: yol, sürenin %20'sinde hızlanıp %20'sinde yavaşlayarak alınır: a = 6,25·s/t², en yüksek hız = s/(0,8·t).
   2. Silindir alanı: iten taraf π/4·D², çeken taraf (mil tarafı) π/4·(D² − d²). Kaldıran taraf seçilir, kapatan öbürüdür.
   3. Açmak için basınç, ikisinin büyüğü:
      a) Yük oranı: W / (η·n·A). η = 0,50: SMC "Best Pneumatics" model seçimi, dikey kaldırmada yük oranı 0,5 ya da altı.
         Kalan yarı sürtünme, ivme, egzoz karşı basıncı ve basınç dalgalanması içindir.
      b) Kuvvet dengesi: (W + Fs + m·a) / (0,85·n·A) + hortum kaybı. 0,85: silindirin kendi sürtünmesi (varsayım).
      Kapatmak için: (−W + Fs + m·a ya da kapalıyken istenen baskı) / (0,85·n·A') + hortum kaybı; kapak kendi ağırlığıyla iniyorsa sıfırdır.
      Alt sınır 1,5 bar: iç pilotlu 5/2 valfler genelde bunun altında anahtarlamaz (SMC SY serisi 0,15 MPa).
   4. Hortum kaybı: Darcy-Weisbach, hava regülatör basıncındaki yoğunlukta, en yüksek hızda. Rakor ve valf kaybı yoktur.
   5. Hava: bir harekette V·(p + pa)/pa, hortum V·p/pa. Serbest hava, pa = 1,013 bar (kompresör debisi de böyle verilir).
      Tank yoksa kompresör hareketin havasını hareket süresinde basmalıdır; tank varsa saatteki ortalama yeter.
      Gereken tank: bir açma-kapama havası, kompresörün devreye girme basıncı ile regülatör + 0,5 bar arasında karşılanır.
   6. Burkulma: Euler, π²EI/(2·strok)²; iki ucu mafsallı, tam açık silindir. Emniyet 5 aranır (yaygın üretici değeri). */

import { sayici, secici } from './dil.js';
import { G, surtunme } from './pompahesap.js';

const PA = 1.013; // bar
const MEKANIK = 0.85;
const EN_AZ = 1.5;
const EN_COK = 10;
/** ISO 15552 çap ve mil, mm */
export const SILINDIRLER = [[32, 12], [40, 16], [50, 20], [63, 20], [80, 25], [100, 25], [125, 32]];
/** Başlangıç: iki Ø50 silindirli KBN kapağı */
export const BASLANGIC = { agirlik: '100', karsi: '0', surtunme: '10', sayi: '2', cap: '50', mil: '20', strok: '1050', yon: 'iter', sureAc: '3', sureKapat: '4', baski: '0', yukOrani: '50', saatte: '10', kompresor: '7', hortumCap: '5', hortumBoy: '3', kacak: '10' };

/** [ad, en az, en çok] */
export const ALANLAR = {
  agirlik: ['Kapak ağırlığı', 1, 5000], karsi: ['Karşı ağırlık', 0, 5000], surtunme: ['Sürtünme', 0, 100], sayi: ['Silindir sayısı', 1, 8], cap: ['Piston çapı', 8, 320], mil: ['Mil çapı', 3, 100], strok: ['Strok', 10, 5000],
  sureAc: ['Açılma süresi', 0.2, 60], sureKapat: ['Kapanma süresi', 0.2, 60], baski: ['Kapalıyken baskı', 0, 20000], yukOrani: ['Yük oranı', 10, 90], saatte: ['Saatteki açılıp kapanma', 0, 3600], kompresor: ['Kompresör basıncı', 2, 16],
  hortumCap: ['Hortum iç çapı', 2, 50], hortumBoy: ['Hortum boyu', 0, 100], kacak: ['Kaçak payı', 0, 100]
};

export function girdiler(k) {
  const g = { yon: k.yon === 'ceker' ? 'ceker' : 'iter' };
  const hatalar = [];
  for (const [a, [ad, az, cok]] of Object.entries(ALANLAR)) {
    const v = String(k[a] ?? '').trim();
    g[a] = v === '' ? NaN : Number(v.replace(',', '.'));
    if (v === '') hatalar.push(`${ad} yazılmamış.`);
    else if (!(g[a] >= az && g[a] <= cok)) hatalar.push(`${ad} ${String(az).replace('.', ',')} ile ${cok} arasında bir sayı olmalı.`);
  }
  if (g.sayi % 1) hatalar.push('Silindir sayısı tam sayı olmalı.');
  if (g.mil >= g.cap) hatalar.push('Mil çapı piston çapından küçük olmalı.');
  return { g, hatalar };
}

export function hesapla(g) {
  const { sayi: n } = g;
  const s = g.strok / 1000;
  const W = (g.agirlik - g.karsi) * G;
  const Fs = (g.surtunme / 100) * g.agirlik * G;
  const kutle = g.agirlik + g.karsi;
  const tam = (Math.PI / 4) * (g.cap / 1000) ** 2;
  const halka = tam - (Math.PI / 4) * (g.mil / 1000) ** 2;
  const [alanAc, alanKapat] = g.yon === 'iter' ? [tam, halka] : [halka, tam];
  const ivme = (t) => (6.25 * s) / t ** 2;
  const enHiz = (t) => s / (0.8 * t);
  const kuvvetAc = W + Fs + kutle * ivme(g.sureAc);
  const kuvvetKapat = Math.max(-W + Fs + kutle * ivme(g.sureKapat), g.baski > 0 ? -W + Fs + g.baski : -Infinity);
  const hortumAlan = (Math.PI / 4) * (g.hortumCap / 1000) ** 2;
  /** Bir silindirin havası bir hortumdan, bar */
  const hortumKaybi = (p, alan, t) => {
    const v = (alan * enHiz(t)) / hortumAlan;
    const ro = (1.204 * (p + PA)) / PA;
    return (surtunme((ro * v * g.hortumCap) / 1000 / 1.82e-5, 0.0015 / g.hortumCap) * (g.hortumBoy / (g.hortumCap / 1000)) * ro * v ** 2) / 2 / 1e5;
  };
  const dengede = (F, alan, t) => { // kayıp basınca bağlı: birkaç turda oturur
    if (F <= 0) return 0;
    const temel = F / (MEKANIK * n * alan) / 1e5;
    let p = temel;
    for (let i = 0; i < 60; i += 1) p = temel + hortumKaybi(Math.min(p, 50), alan, t);
    return p;
  };
  const pYuk = Math.max(0, W) / ((g.yukOrani / 100) * n * alanAc) / 1e5;
  const [denAc, pKapat] = [dengede(kuvvetAc, alanAc, g.sureAc), dengede(kuvvetKapat, alanKapat, g.sureKapat)];
  const pAc = Math.max(pYuk, denAc);
  const ham = Math.max(pAc, pKapat, EN_AZ);
  const p = Math.ceil(ham * 10 - 1e-6) / 10; // regülatör 0,1 bara yuvarlanır
  const sinir = ham === EN_AZ ? 'enaz' : pAc >= pKapat ? (pYuk >= pAc ? 'yuk' : 'ac') : 'kapat';
  const hava = (alan) => (n * alan * s * 1000 * (p + PA) + n * hortumAlan * g.hortumBoy * 1000 * p) / PA; // litre, serbest hava
  const [havaAc, havaKapat] = [hava(alanAc), hava(alanKapat)];
  const pay = 1 + g.kacak / 100;
  const cevrim = havaAc + havaKapat;
  const kullan = g.kompresor - p - 0.5;
  const kayipsiz = Math.max(pYuk, kuvvetAc / (MEKANIK * n * alanAc) / 1e5, kuvvetKapat / (MEKANIK * n * alanKapat) / 1e5);
  const burkulma = (Math.PI ** 2 * 2.1e11 * (Math.PI / 64) * (g.mil / 1000) ** 4) / (2 * s) ** 2;
  const itme = g.yon === 'iter' ? kuvvetAc / n : Math.max(0, kuvvetKapat / n);
  return {
    W, Fs, kuvvetAc, kuvvetKapat, alanAc, alanKapat, pDenge: Math.max(0, W) / (n * alanAc) / 1e5, pAc, pKapat, p, ham, sinir, olur: p <= EN_COK, hortumDar: p > EN_COK && kayipsiz <= EN_COK,
    yukOrani: Math.max(0, W) / (n * alanAc * p * 1e5), itmeGucu: n * alanAc * p * 1e5,
    havaAc, havaKapat, cevrim, anlikAc: (havaAc / g.sureAc) * 60, anlikKapat: (havaKapat / g.sureKapat) * 60,
    tanksiz: (Math.max(havaAc / g.sureAc, havaKapat / g.sureKapat) * 60 * pay) / 1000, ortalama: ((cevrim * g.saatte) / 60 / 1000) * pay, tank: kullan > 0 ? (cevrim * PA) / kullan : null,
    hizAc: enHiz(g.sureAc), hizKapat: enHiz(g.sureKapat), enerji: (kutle * enHiz(g.sureKapat) ** 2) / 2 / n, hortumHiz: (alanAc * enHiz(g.sureAc)) / hortumAlan, hortumKaybi: hortumKaybi(p, alanAc, g.sureAc),
    sikisma: Math.max(0, n * alanKapat * p * 1e5 + W), burkulma: itme > 0 ? burkulma / itme : null
  };
}

/** Ekranda ve raporda aynı uyarılar */
export function uyarilar(g, r, dil = 'tr') {
  const c = secici(dil);
  const n = sayici(dil);
  const l = [];
  const ek = (ne, tr, en, de) => l.push({ ne, yazi: c(tr, en, de) });
  if (r.hortumDar) { ek('hata', 'Bu hortumla kapak bu sürede hareket edemez: hava hortumdan yetişmiyor. Hortumu genişletin, kısaltın ya da süreyi uzatın.', 'The door cannot move this fast with this tubing: the air cannot pass quickly enough. Use larger or shorter tubing, or a longer travel time.', 'Mit diesem Schlauch ist die Fahrzeit nicht erreichbar: die Luft strömt nicht schnell genug nach. Größeren oder kürzeren Schlauch oder längere Fahrzeit wählen.'); return l; }
  if (r.p > EN_COK) ek('hata', `${n(r.p)} bar gerekiyor; pnömatik silindirler genelde en çok ${EN_COK} bara dayanır. Daha büyük piston seçin.`, `${n(r.p)} bar is required; pneumatic cylinders are usually limited to ${EN_COK} bar. Choose a larger bore.`, `${n(r.p)} bar erforderlich; Pneumatikzylinder sind meist bis ${EN_COK} bar zugelassen. Größeren Kolben wählen.`);
  else if (r.p > g.kompresor - 1) ek('hata', `Regülatör ${n(r.p)} bar istiyor, kompresör ${n(g.kompresor)} barda devreye giriyor. En az 1 bar fark bırakın: pistonu büyütün ya da kompresör basıncını artırın.`, `The regulator needs ${n(r.p)} bar, but the compressor cuts in at ${n(g.kompresor)} bar. Keep at least 1 bar difference: use a larger bore or a higher compressor pressure.`, `Der Regler braucht ${n(r.p)} bar, der Kompressor schaltet bei ${n(g.kompresor)} bar ein. Mindestens 1 bar Abstand halten: größerer Kolben oder höherer Kompressordruck.`);
  if (r.burkulma !== null && r.burkulma < 5) ek(r.burkulma < 2.5 ? 'hata' : 'uyari', `Mil uzun ve ince: burkulma emniyeti ${n(r.burkulma)}, en az 5 istenir. Mili kalınlaştırın ya da üreticinin burkulma çizelgesine bakın.`, `Long, slender rod: buckling safety is ${n(r.burkulma)}, at least 5 is recommended. Use a thicker rod or check the manufacturer's buckling chart.`, `Lange, schlanke Kolbenstange: Knicksicherheit ${n(r.burkulma)}, mindestens 5 empfohlen. Dickere Stange wählen oder Knickdiagramm des Herstellers prüfen.`);
  if (Math.max(r.hizAc, r.hizKapat) > 0.5) ek('uyari', `Kapak ${n(Math.max(r.hizAc, r.hizKapat), 2)} m/s hıza çıkıyor. Uçta darbe olmaması için süreyi uzatın ya da silindirin yastık kapasitesini denetleyin.`, `The door reaches ${n(Math.max(r.hizAc, r.hizKapat), 2)} m/s. Increase the travel time or check the cylinder's cushioning capacity to avoid end impact.`, `Die Tür erreicht ${n(Math.max(r.hizAc, r.hizKapat), 2)} m/s. Fahrzeit verlängern oder Dämpfungsvermögen des Zylinders prüfen.`);
  if (r.hortumKaybi > 0.15 * r.p && r.sinir === 'ac') ek('uyari', `Hortum dar: açarken yaklaşık ${n(r.hortumKaybi)} bar kayıp, gereken basıncı bu yükseltiyor. Daha geniş hortum kullanın ya da süreyi uzatın.`, `Tubing is narrow: about ${n(r.hortumKaybi)} bar loss while opening, which raises the required pressure. Use larger tubing or a longer travel time.`, `Schlauch zu eng: etwa ${n(r.hortumKaybi)} bar Verlust beim Öffnen, dadurch steigt der nötige Druck. Größeren Schlauch oder längere Fahrzeit wählen.`);
  if (r.sinir === 'enaz') ek('bilgi', `Kapak hafif; basıncı kuvvet değil, valfin çalışabilmesi için gereken en az ${n(EN_AZ)} bar belirliyor.`, `Light door; the pressure is set by the minimum ${n(EN_AZ)} bar needed for valve operation, not by the force.`, `Leichte Tür; der Druck wird durch die für das Ventil nötigen ${n(EN_AZ)} bar bestimmt, nicht durch die Kraft.`);
  if (r.sinir === 'kapat') ek('bilgi', 'Basıncı açma değil, kapatma belirliyor.', 'The pressure is determined by closing, not by opening.', 'Der Druck wird durch das Schließen bestimmt, nicht durch das Öffnen.');
  if (r.W > 0) ek('uyari', 'Hava kesilirse kapak kendi ağırlığıyla iner. Kilitli silindir ya da silindir girişine pilot kontrollü çek valf kullanın.', 'If the air supply fails, the door descends by its own weight. Use cylinders with a rod lock or pilot-operated check valves at the cylinder ports.', 'Bei Druckluftausfall sinkt die Tür durch ihr Eigengewicht. Zylinder mit Klemmung oder entsperrbare Rückschlagventile am Zylinder einsetzen.');
  ek('uyari', `Kapanırken sıkıştırma kuvveti ${n(r.sikisma / 1000)} kN'a varır. El sıkışmasına karşı önlem (ışık perdesi, kenar emniyeti) risk değerlendirmesiyle belirlenmelidir.`, `Closing force can reach ${n(r.sikisma / 1000)} kN. Protection against crushing (light curtain, safety edge) must be defined by risk assessment.`, `Die Schließkraft kann ${n(r.sikisma / 1000)} kN erreichen. Schutz gegen Quetschen (Lichtvorhang, Schaltleiste) ist per Risikobeurteilung festzulegen.`);
  const sira = { hata: 0, uyari: 1, bilgi: 2 };
  return l.sort((a, b) => sira[a.ne] - sira[b.ne]);
}

/** Aynı kapak, başka silindirlerle */
export const karsilastir = (g) => SILINDIRLER.map(([cap, mil]) => { const r = hesapla({ ...g, cap, mil }); return { cap, mil, r, uygun: r.olur && r.p <= g.kompresor - 1 && (r.burkulma === null || r.burkulma >= 5) }; });
