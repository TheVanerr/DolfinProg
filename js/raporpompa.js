/* Pompa hesabının raporu, üç dilde. Düzen js/rapor.js */

import { sayici, secici } from './dil.js';
import { hat, uyarilar } from './pompahesap.js';

const TIP = {
  'Tek kademeli paslanmaz santrifüj, açık çark, rakor bağlantılı': ['Single-stage stainless centrifugal pump, open impeller, threaded', 'Einstufige Edelstahl-Kreiselpumpe, offenes Laufrad, Gewindeanschluss'],
  'Tek kademeli paslanmaz santrifüj, kapalı çark, rakor bağlantılı': ['Single-stage stainless centrifugal pump, closed impeller, threaded', 'Einstufige Edelstahl-Kreiselpumpe, geschlossenes Laufrad, Gewindeanschluss'],
  'Uçtan emişli monoblok santrifüj (EN 733 ölçülü), kapalı çark': ['End-suction close-coupled centrifugal pump (EN 733), closed impeller', 'Blockpumpe mit axialem Eintritt (EN 733), geschlossenes Laufrad'],
  'Uçtan emişli paslanmaz (AISI 316L) monoblok santrifüj, kapalı çark': ['End-suction close-coupled stainless pump (AISI 316L), closed impeller', 'Edelstahl-Blockpumpe (AISI 316L) mit axialem Eintritt, geschlossenes Laufrad'],
  'Çift çarklı paslanmaz santrifüj, kapalı çark, rakor bağlantılı': ['Twin-impeller stainless centrifugal pump, closed impellers, threaded', 'Zweistufige Edelstahl-Kreiselpumpe, geschlossene Laufräder, Gewindeanschluss']
};
const MALZEME = { paslanmaz: ['Paslanmaz çelik', 'Stainless steel', 'Edelstahl'], celik: ['Siyah çelik', 'Carbon steel', 'Stahl schwarz'], galvaniz: ['Galvaniz', 'Galvanised steel', 'Stahl verzinkt'], plastik: ['PVC, PP, PE', 'PVC, PP, PE', 'PVC, PP, PE'], hortum: ['Hortum', 'Hose', 'Schlauch'] };

export function pompaRaporu({ g, pompa, r, k, kaynak }, dil) {
  const c = secici(dil);
  const n = sayici(dil);
  const t = (v, b = 2) => n(v, b, true);
  const ozel = !pompa.kaynak;
  const mal = (a) => c(...(MALZEME[k[a]] || MALZEME.paslanmaz));
  const boru = (cap, boy, a) => `Ø${t(cap)} mm, ${t(boy)} m, ${mal(a)}`;
  const parca = [[g.basmaD90, '90° dirsek', '90° elbow', 'Bogen 90°'], [g.basmaD90u, '90° uzun dirsek', '90° long elbow', 'Bogen 90° lang'], [g.basmaD45, '45° dirsek', '45° elbow', 'Bogen 45°'], [g.basmaTe, 'T yandan', 'tee (branch)', 'T-Stück (Abzweig)'], [g.basmaVana, 'küresel vana', 'ball valve', 'Kugelhahn'], [g.basmaKelebek, 'kelebek vana', 'butterfly valve', 'Absperrklappe'], [g.basmaCek, 'çekvalf', 'check valve', 'Rückschlagventil']].filter(([a]) => a > 0).map(([a, ...ad]) => `${t(a)} × ${c(...ad)}`).join(', ') || '–';
  const kayip = [[c('Yükseklik farkı', 'Elevation difference', 'Höhendifferenz'), r.h.statik], [c('Emiş hattı', 'Suction line', 'Saugleitung'), r.h.hEmis], [c('Basma borusu', 'Discharge pipe', 'Druckleitung'), r.h.basma.boru], [c('Dirsek ve vanalar', 'Elbows and valves', 'Bögen und Armaturen'), r.h.basma.baglanti], [c('Filtre', 'Filter', 'Filter'), r.h.hFiltre], [c('Kollektör', 'Manifold', 'Verteiler'), r.h.hKol], [c('Nozzle’a kalan', 'Remaining at nozzle', 'Verbleibend an der Düse'), r.h.hNozzle], [c('Pompanın bastığı', 'Pump head', 'Förderhöhe der Pumpe'), r.basma]];
  const dizi = (fn, a, b) => Array.from({ length: 61 }, (_, i) => { const q = a + ((b - a) * i) / 60; return [q, fn(q)]; });
  const enX = r.qMax * 1.05;
  const u = uyarilar(g, pompa, r, dil);
  return {
    baslik: c('Pompa Hesabı', 'Pump Calculation', 'Pumpenberechnung'),
    bolumler: [
      { tur: 'ozet', degerler: [{ ad: c('Nozzle’daki basınç', 'Pressure at the nozzle', 'Druck an der Düse'), deger: n(r.nozzleBasinc, 2), birim: 'bar' }, { ad: c('Toplam debi', 'Total flow', 'Gesamtförderstrom'), deger: n(r.q), birim: 'm³/h' }, { ad: c('Pompa çıkış manometresi', 'Gauge at pump outlet', 'Manometer am Pumpenaustritt'), deger: n(r.manometre, 2), birim: 'bar' }],
        alt: ozel ? c('Pompa: eğrisi elle girildi', 'Pump: curve entered manually', 'Pumpe: Kennlinie manuell eingegeben') : `${c('Pompa', 'Pump', 'Pumpe')}: ${pompa.marka} ${pompa.model}. ${dil === 'tr' ? pompa.tip : (TIP[pompa.tip] || [pompa.tip, pompa.tip])[dil === 'en' ? 0 : 1]}` },
      { tur: 'bilgi', baslik: c('Sonuçlar', 'Results', 'Ergebnisse'), satirlar: [
        [c('Bir nozzle debisi', 'Flow per nozzle', 'Volumenstrom je Düse'), `${n(r.nozzleDebi)} l/min`], [c('Su çıkış hızı', 'Water outlet velocity', 'Austrittsgeschwindigkeit'), `${n(r.cikis, 0)} m/s`], [c('Pompa basma yüksekliği', 'Pump head', 'Förderhöhe'), `${n(r.basma)} m`], [c('Basma hızı', 'Discharge velocity', 'Geschwindigkeit Druckleitung'), `${n(r.h.basma.v)} m/s`], [c('Emiş hızı', 'Suction velocity', 'Geschwindigkeit Saugleitung'), `${n(r.h.emis.v)} m/s`],
        [c('NPSH, var olan', 'NPSH available', 'NPSH vorhanden'), `${n(r.npshVar)} m`], [c('NPSH, gereken', 'NPSH required', 'NPSH erforderlich'), r.npshGerek === null ? '–' : `${n(r.npshGerek)} m`], [c('Mil gücü', 'Shaft power', 'Wellenleistung'), r.mil === null ? '–' : `${n(r.mil, 2)} kW`], [c('Motor gücü', 'Motor power', 'Motorleistung'), pompa.kW ? `${n(pompa.kW, 2)} kW` : '–'], [c('Pompa verimi', 'Pump efficiency', 'Pumpenwirkungsgrad'), r.verim ? `${n(r.verim * 100, 0)} %` : '–']] },
      { tur: 'bilgi', baslik: c('Girilenler', 'Input data', 'Eingaben'), satirlar: [
        [c('Su sıcaklığı', 'Water temperature', 'Wassertemperatur'), `${t(g.sicaklik)} °C`], [c('Su seviyesi, pompadan', 'Water level above pump', 'Wasserstand über Pumpe'), `${t(g.seviye)} m`], [c('Rakım', 'Altitude', 'Höhe ü. NN'), `${t(g.rakim)} m`], [c('Çalışma frekansı', 'Operating frequency', 'Betriebsfrequenz'), `${t(g.frekans)} Hz`], [c('Hedef basınç', 'Target pressure', 'Zieldruck'), g.hedef ? `${t(g.hedef)} bar` : '–'], [c('Nozzle sayısı', 'Number of nozzles', 'Anzahl Düsen'), t(g.nozzleSayi)],
        [c('Nozzle', 'Nozzle', 'Düse'), g.delik ? `Ø${t(g.nozzleDelik)} mm, Cd ${t(g.nozzleCd)}` : `${t(g.nozzleDebi)} l/min @ ${t(g.nozzleBasinc)} bar`],
        [c('Emiş borusu', 'Suction pipe', 'Saugleitung'), boru(g.emisCap, g.emisBoy, 'emisMalzeme')], [c('Emiş bağlantıları', 'Suction fittings', 'Formstücke Saugseite'), `${t(g.emisD90)} × ${c('90° dirsek', '90° elbow', 'Bogen 90°')}, ${t(g.emisVana)} × ${c('vana', 'valve', 'Ventil')}`], [c('Basma borusu', 'Discharge pipe', 'Druckleitung'), boru(g.basmaCap, g.basmaBoy, 'basmaMalzeme')], [c('Basma bağlantıları', 'Discharge fittings', 'Formstücke Druckseite'), parca], [c('Nozzle yüksekliği, pompadan', 'Nozzle height above pump', 'Düsenhöhe über Pumpe'), `${t(g.yukseklik)} m`],
        [c('Kollektör', 'Manifold', 'Verteiler'), `${t(g.kolSayi)} × Ø${t(g.kolCap)} mm, ${t(g.kolBoy)} m`], [c('Filtre kaybı, emiş / basma', 'Filter loss, suction / discharge', 'Filterverlust, Saug- / Druckseite'), `${t(g.emisFiltre)} / ${t(g.filtre)} bar`]] },
      ...(u.length ? [{ tur: 'uyari', baslik: c('Uyarılar', 'Warnings', 'Warnungen'), liste: u }] : []),
      { tur: 'grafik', baslik: c('Pompa ve hat eğrisi', 'Pump and system curve', 'Pumpen- und Anlagenkennlinie'), xAd: c('Debi (m³/h)', 'Flow (m³/h)', 'Förderstrom (m³/h)'), yAd: c('Basma yüksekliği (m)', 'Head (m)', 'Förderhöhe (m)'), enX, enY: Math.max(...r.f.egri.map((x) => x[1])) * 1.1,
        seriler: [{ ad: c('Pompa', 'Pump', 'Pumpe'), renk: '#d00000', noktalar: dizi((q) => r.H(Math.min(r.qMax, Math.max(r.qMin, q))), r.qMin, r.qMax) }, { ad: c('Hat', 'System', 'Anlage'), renk: '#2a78d6', kesik: true, noktalar: dizi((q) => hat(g, q).toplam, 0, enX) }], nokta: { x: r.q, y: r.basma, ad: c('Çalışma noktası', 'Operating point', 'Betriebspunkt') } },
      { tur: 'tablo', baslik: c('Basınç dağılımı', 'Pressure distribution', 'Druckverteilung'), basliklar: ['', 'm', 'bar'], satirlar: kayip.map(([ad, v]) => [ad, n(v, 2), n(v / r.h.bar, 2)]), kalin: 7 },
      { tur: 'not', baslik: c('Yöntem', 'Method', 'Verfahren'), satirlar: [
        c('Boru: Darcy-Weisbach ve Colebrook-White. Bağlantılar: K = n·fT. Kollektör kaybı, suyunu yol boyunca dağıttığı için üçte bir alınır. NPSH: atmosfer basıncı, buhar basıncı, seviye ve emiş kaybından.', 'Pipes: Darcy-Weisbach with Colebrook-White. Fittings: K = n·fT. Manifold loss is taken as one third because the flow is distributed along its length. NPSH from atmospheric pressure, vapour pressure, level and suction losses.', 'Rohre: Darcy-Weisbach mit Colebrook-White. Formstücke: K = n·fT. Der Verteilerverlust wird wegen der verteilten Entnahme zu einem Drittel angesetzt. NPSH aus Luftdruck, Dampfdruck, Wasserstand und Saugverlusten.'),
        ...(kaynak ? [`${c('Pompa eğrisi', 'Pump curve', 'Pumpenkennlinie')}: ${kaynak.baslik.replace('teknik katalog (Almanca)', c('teknik katalog (Almanca)', 'technical catalogue (German)', 'Technischer Katalog')).replace(/ katalog\b/, c(' katalog', ' catalogue', ' Katalog'))}, ${c('s.', 'p.', 'S.')} ${pompa.sayfa}`] : [])] }
    ]
  };
}
