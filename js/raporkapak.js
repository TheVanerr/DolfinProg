/* Pnömatik kapak hesabının raporu, üç dilde. Düzen js/rapor.js */

import { sayici, secici } from './dil.js';
import { hesapla, karsilastir, uyarilar } from './kapakhesap.js';

/** Kapak ağırlığına göre gereken regülatör basıncı */
export function basincEgrisi(g) {
  const en = Math.max(20, g.agirlik * 1.8);
  return { en, noktalar: Array.from({ length: 61 }, (_, i) => { const agirlik = Math.max(1, (en * i) / 60); return [agirlik, Math.min(99, hesapla({ ...g, agirlik }).ham)]; }) };
}

export function kapakRaporu({ g, r }, dil) {
  const c = secici(dil);
  const n = sayici(dil);
  const t = (v) => n(v, 2, true);
  const e = basincEgrisi(g);
  const debi = (v) => n(v, v < 0.1 ? 3 : 2);
  return {
    baslik: c('Pnömatik Kapak Hesabı', 'Pneumatic Door Calculation', 'Berechnung der pneumatischen Tür'),
    bolumler: [
      { tur: 'ozet', degerler: [{ ad: c('Regülatör ayarı', 'Regulator setting', 'Reglereinstellung'), deger: n(r.p), birim: 'bar' }, { ad: c('Kompresör debisi, hava tankı yoksa', 'Compressor flow, without air receiver', 'Kompressorleistung, ohne Druckluftbehälter'), deger: debi(r.tanksiz), birim: 'm³/min' }, { ad: c('Kompresör debisi, hava tankıyla', 'Compressor flow, with air receiver', 'Kompressorleistung, mit Druckluftbehälter'), deger: debi(r.ortalama), birim: 'm³/min' }],
        alt: r.tank ? c(`Tankla çalışmak için bu kapağa ayrılmış en az ${n(r.tank, 0)} L hava tankı gerekir. Debiler serbest hava (emiş koşulu) değeridir.`, `Operation with a receiver needs at least ${n(r.tank, 0)} L of storage reserved for this door. Flows are free air delivery (intake conditions).`, `Für den Betrieb mit Behälter sind mindestens ${n(r.tank, 0)} L Speichervolumen für diese Tür nötig. Volumenströme als Ansaugluft (FAD).`) : '' },
      { tur: 'bilgi', baslik: c('Sonuçlar', 'Results', 'Ergebnisse'), satirlar: [
        [c('Kapağı yalnız dengeleyen basınç', 'Pressure that only balances the door', 'Druck nur zum Halten der Tür'), `${n(r.pDenge, 2)} bar`], [c('Açmak için gereken basınç', 'Pressure required to open', 'Erforderlicher Druck zum Öffnen'), `${n(r.pAc, 2)} bar`], [c('Kapatmak için gereken basınç', 'Pressure required to close', 'Erforderlicher Druck zum Schließen'), r.pKapat ? `${n(r.pKapat, 2)} bar` : c('kendi ağırlığıyla iner', 'descends by own weight', 'sinkt durch Eigengewicht')], [c('Yük oranı', 'Load factor', 'Lastfaktor'), `${n(r.yukOrani * 100, 0)} %`], [c('Kaldırma kuvveti, toplam', 'Lifting force, total', 'Hubkraft, gesamt'), `${n(r.itmeGucu, 0)} N`], [c('Kapanırken en büyük kuvvet', 'Maximum closing force', 'Maximale Schließkraft'), `${n(r.sikisma, 0)} N`],
        [c('Hava, açma / kapama', 'Air per opening / closing', 'Luft je Öffnen / Schließen'), `${n(r.havaAc)} / ${n(r.havaKapat)} NL`], [c('Anlık debi, açma / kapama', 'Peak flow, opening / closing', 'Spitzenverbrauch, Öffnen / Schließen'), `${n(r.anlikAc, 0)} / ${n(r.anlikKapat, 0)} NL/min`], [c('En yüksek hız, açma / kapama', 'Peak velocity, opening / closing', 'Höchstgeschw., Öffnen / Schließen'), `${n(r.hizAc, 2)} / ${n(r.hizKapat, 2)} m/s`], [c('Uçta enerji, silindir başına', 'End-of-stroke energy per cylinder', 'Endlagenenergie je Zylinder'), `${n(r.enerji)} J`], [c('Hortumda kayıp, açarken', 'Tubing loss while opening', 'Schlauchverlust beim Öffnen'), `${n(r.hortumKaybi, 2)} bar`], [c('Mil burkulma emniyeti', 'Rod buckling safety', 'Knicksicherheit Kolbenstange'), r.burkulma === null ? '–' : n(r.burkulma)]] },
      { tur: 'bilgi', baslik: c('Girilenler', 'Input data', 'Eingaben'), satirlar: [
        [c('Kapak ağırlığı', 'Door weight', 'Türgewicht'), `${t(g.agirlik)} kg`], [c('Karşı ağırlık', 'Counterweight', 'Gegengewicht'), `${t(g.karsi)} kg`], [c('Sürtünme', 'Friction', 'Reibung'), `${t(g.surtunme)} %`], [c('Kapalıyken baskı', 'Clamping force when closed', 'Anpresskraft geschlossen'), `${t(g.baski)} N`], [c('Silindir', 'Cylinders', 'Zylinder'), `${t(g.sayi)} × Ø${t(g.cap)}/${t(g.mil)} × ${t(g.strok)} mm`], [c('Kapağı kaldıran', 'Lifting side', 'Hubseite'), g.yon === 'iter' ? c('piston tarafı (mil çıkar)', 'piston side (rod extends)', 'Kolbenseite (Stange fährt aus)') : c('mil tarafı (mil girer)', 'rod side (rod retracts)', 'Stangenseite (Stange fährt ein)')],
        [c('Açılma / kapanma süresi', 'Opening / closing time', 'Öffnungs- / Schließzeit'), `${t(g.sureAc)} / ${t(g.sureKapat)} s`], [c('Saatte açılıp kapanma', 'Cycles per hour', 'Zyklen pro Stunde'), t(g.saatte)], [c('İzin verilen yük oranı', 'Permitted load factor', 'Zulässiger Lastfaktor'), `${t(g.yukOrani)} %`], [c('Kompresör en düşük basıncı', 'Compressor cut-in pressure', 'Einschaltdruck Kompressor'), `${t(g.kompresor)} bar`], [c('Hortum, silindir ucu başına', 'Tubing per cylinder port', 'Schlauch je Zylinderanschluss'), `Ø${t(g.hortumCap)} mm, ${t(g.hortumBoy)} m`], [c('Kaçak payı', 'Leakage allowance', 'Leckagezuschlag'), `${t(g.kacak)} %`]] },
      { tur: 'uyari', baslik: c('Uyarılar', 'Warnings', 'Warnungen'), liste: uyarilar(g, r, dil) },
      { tur: 'grafik', baslik: c('Kapak ağırlığına göre regülatör basıncı', 'Regulator pressure by door weight', 'Reglerdruck nach Türgewicht'), xAd: c('Kapak ağırlığı (kg)', 'Door weight (kg)', 'Türgewicht (kg)'), yAd: c('Basınç (bar)', 'Pressure (bar)', 'Druck (bar)'), enX: e.en, enY: Math.max(g.kompresor, r.p * 1.2),
        seriler: [{ ad: c('Gereken basınç', 'Required pressure', 'Erforderlicher Druck'), renk: '#d00000', noktalar: e.noktalar }, { ad: c('Sınır: kompresör − 1 bar', 'Limit: compressor − 1 bar', 'Grenze: Kompressor − 1 bar'), renk: '#2a78d6', kesik: true, noktalar: [[0, g.kompresor - 1], [e.en, g.kompresor - 1]] }], nokta: { x: g.agirlik, y: r.p, ad: c('Bu kapak', 'This door', 'Diese Tür') } },
      { tur: 'tablo', baslik: c('Başka silindirlerle', 'With other cylinder sizes', 'Mit anderen Zylindergrößen'), basliklar: [c('Piston / mil (mm)', 'Bore / rod (mm)', 'Kolben / Stange (mm)'), c('Regülatör (bar)', 'Regulator (bar)', 'Regler (bar)'), c('Tanksız (m³/dk)', 'No receiver (m³/min)', 'Ohne Behälter (m³/min)'), c('Uygun', 'Suitable', 'Geeignet')],
        satirlar: karsilastir(g).map((x) => [`Ø${x.cap} / ${x.mil}`, x.r.olur ? n(x.r.p) : '> 10', x.r.olur ? debi(x.r.tanksiz) : '–', x.uygun ? c('evet', 'yes', 'ja') : c('hayır', 'no', 'nein')]), kalin: karsilastir(g).findIndex((x) => x.cap === g.cap && x.mil === g.mil) },
      { tur: 'not', baslik: c('Yöntem', 'Method', 'Verfahren'), satirlar: [
        c('Açma basıncı, yük oranı (kapak ağırlığı / kuramsal silindir kuvveti) ile kuvvet dengesinin büyüğüdür. Dikey kaldırmada yük oranı 0,5: SMC Best Pneumatics. Hava tüketimi ANR koşulunda, hortumlar dahildir. Burkulma: Euler, iki ucu mafsallı, tam açık silindir.', 'Opening pressure is the larger of load factor (door weight / theoretical cylinder force) and force balance. Load factor 0.5 for vertical lifting: SMC Best Pneumatics. Air consumption is free air including tubing. Buckling: Euler, pinned ends, fully extended cylinder.', 'Der Öffnungsdruck ist der größere Wert aus Lastfaktor (Türgewicht / theoretische Zylinderkraft) und Kräftegleichgewicht. Lastfaktor 0,5 beim vertikalen Heben: SMC Best Pneumatics. Luftverbrauch als Ansaugluft inklusive Schläuche. Knickung: Euler, beidseitig gelenkig, Zylinder ganz ausgefahren.'),
        c('Kompresör yalnız bu kapak için hesaplanmıştır; aynı hattaki öbür hava tüketicileri eklenmelidir.', 'The compressor is sized for this door only; add other air consumers on the same line.', 'Der Kompressor ist nur für diese Tür berechnet; weitere Verbraucher am selben Netz sind zu addieren.')] }
    ]
  };
}
