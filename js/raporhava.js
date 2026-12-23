/* Hava bıçağı hesabının raporu, üç dilde. Düzen js/rapor.js */

import { sayici, secici } from './dil.js';
import { hesapla, KATALOG } from './havahesap.js';

const MALZEME = { paslanmaz: ['Paslanmaz boru', 'Stainless pipe', 'Edelstahlrohr'], celik: ['Siyah çelik boru', 'Carbon steel pipe', 'Stahlrohr'], galvaniz: ['Galvaniz boru', 'Galvanised pipe', 'Verzinktes Rohr'], pvc: ['PVC, PE, içi düz hortum', 'PVC, PE, smooth hose', 'PVC, PE, glatter Schlauch'], hortum: ['Telli (spiral) hortum', 'Spiral wire hose', 'Spiralschlauch'], pasli: ['Paslı çelik', 'Rusted steel', 'Rostiger Stahl'] };
const DIRSEK = { genis: ['geniş dönüşlü', 'long radius', 'großer Radius'], dar: ['dar dönüşlü', 'short radius', 'kleiner Radius'], keskin: ['keskin gönye', 'mitred', 'Segmentbogen, scharf'], disli: ['dişli', 'threaded', 'Gewinde'] };
const AGIZ = { yuvarlak: ['Yuvarlatılmış', 'Rounded', 'Abgerundet'], pahli: ['Pahlı dudak', 'Bevelled lip', 'Angefaste Lippe'], keskin: ['Keskin kenar', 'Sharp-edged', 'Scharfkantig'], ozel: ['Özel', 'Custom', 'Benutzerdefiniert'] };
const TIP = { yankanal: ['Yan kanallı', 'Side channel', 'Seitenkanal'], santrifuj: ['Santrifüj', 'Centrifugal', 'Radial'] };
const KAYIP = { filtre: ['Emiş filtresi', 'Intake filter', 'Ansaugfilter'], surtunme: ['Boru sürtünmesi', 'Pipe friction', 'Rohrreibung'], dirsek: ['Dirsekler', 'Elbows', 'Bögen'], ek: ['Vana ve ek parçalar', 'Valves and fittings', 'Armaturen und Formstücke'], diger: ['Diğer', 'Other', 'Sonstige'], dagitim: ['Kollara ayrılma', 'Branching, area change', 'Aufteilung, Querschnittsänderung'], kol: ['Kollar', 'Branches', 'Abzweige'], giris: ['Bıçak girişi', 'Knife inlet', 'Eintritt Luftmesser'], bogulma: ['Boruda ses hızı sınırı', 'Sonic limit in pipe', 'Schallgrenze im Rohr'], agiz: ['Ağızda hıza dönüşen', 'Converted to velocity at slot', 'Im Spalt in Geschwindigkeit umgesetzt'] };

export function havaRaporu(form, dil) {
  const c = secici(dil);
  const n = sayici(dil);
  const t = (v, b = 2) => n(v, b, true);
  const o = (v) => n(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 1 : 2);
  const r = hesapla(form, dil);
  const { g } = r;
  const hedef = g.kip === 'hedef';
  const kat = KATALOG[form.katalog];
  const adli = (l, k) => c(...l[k]);
  const hiz = { ad: c('Ağızdan çıkış hızı', 'Slot outlet velocity', 'Austrittsgeschwindigkeit'), deger: o(r.hiz), birim: 'm/s' };
  const parca = { ad: c(`Parçada (${t(g.mesafe)} mm)`, `At the part (${t(g.mesafe)} mm)`, `Am Teil (${t(g.mesafe)} mm)`), deger: o(r.parcaHiz), birim: 'm/s' };
  const basinc = { ad: hedef ? c('Gereken blower basıncı', 'Required blower pressure', 'Erforderlicher Gebläsedruck') : c('Blower basıncı', 'Blower pressure', 'Gebläsedruck'), deger: o(r.basinc), birim: 'mbar' };
  const debi = { ad: hedef ? c('Gereken debi, emişte', 'Required intake flow', 'Erforderlicher Ansaugvolumenstrom') : c('Debi, emişte', 'Intake flow', 'Ansaugvolumenstrom'), deger: n(r.debi, 0), birim: 'm³/h' };
  const v = r.grafik;
  return {
    baslik: c('Hava Bıçağı Hesabı', 'Air Knife Calculation', 'Luftmesser-Berechnung'),
    bolumler: [
      { tur: 'ozet', degerler: hedef ? [basinc, debi, hiz] : [hiz, parca, debi], alt: !hedef && form.blowerAdi ? `Blower: ${form.blowerAdi}` : '' },
      { tur: 'bilgi', baslik: c('Sonuçlar', 'Results', 'Ergebnisse'), satirlar: [
        ...[hedef ? parca : basinc].map((x) => [x.ad, `${x.deger} ${x.birim}`]), [c('Bıçak içi basınç', 'Pressure inside knife', 'Druck im Luftmesser'), `${o(r.bicakBasinc)} mbar`], [c('Debi, normal (0 °C)', 'Standard flow (0 °C)', 'Normvolumenstrom (0 °C)'), `${n(r.debiNormal, 0)} Nm³/h`], [c('Boruda hız', 'Pipe velocity', 'Geschwindigkeit im Rohr'), `${o(r.boruHiz)} m/s`],
        [c('Mil gücü, yaklaşık', 'Shaft power, approx.', 'Wellenleistung, ca.'), `${o(r.guc)} kW`], [c('Blower çıkış havası', 'Blower outlet air', 'Austrittstemperatur Gebläse'), `${n(r.sicaklik, 0)} °C`], [c('Parçaya itme kuvveti', 'Force on part', 'Kraft auf das Teil'), `${o(r.kuvvet)} N`], [c('Metre başına kuvvet', 'Force per metre', 'Kraft pro Meter'), `${o(r.kuvvetMetre)} N/m`]] },
      { tur: 'bilgi', baslik: c('Girilenler', 'Input data', 'Eingaben'), satirlar: [
        ...(hedef ? [[c('İstenen hız', 'Required velocity', 'Gewünschte Geschwindigkeit'), `${t(g.hedefHiz)} m/s, ${g.hedefYer === 'parca' ? c('parçada', 'at the part', 'am Teil') : c('ağızda', 'at the slot', 'am Spalt')}`]] : [
          ...(g.egriTipi === 'basit' ? [[c('En büyük debi', 'Maximum flow', 'Max. Volumenstrom'), `${t(g.maxDebi)} ${g.debiEsas === 'normal' ? 'Nm³/h' : 'm³/h'}`], [c('En büyük basınç', 'Maximum pressure', 'Max. Druck'), `${t(g.maxBasinc)} mbar`]] : [[c('Blower eğrisi', 'Blower curve', 'Gebläsekennlinie'), c('noktalardan', 'from points', 'aus Punkten')]]),
          [c('Çalışma frekansı', 'Operating frequency', 'Betriebsfrequenz'), `${t(g.hz)} Hz`], [c('Motor gücü', 'Motor power', 'Motorleistung'), g.motorGucu ? `${t(g.motorGucu)} kW` : '–']]),
        [c('Blower tipi', 'Blower type', 'Gebläsetyp'), adli(TIP, g.blowerTipi)], [c('Emiş havası, rakım', 'Intake air, altitude', 'Ansaugluft, Höhe'), `${t(g.sicaklikOrtam)} °C, ${t(g.rakim)} m`], [c('Boru', 'Pipe', 'Rohr'), `Ø${t(g.boruCap)} mm, ${t(g.boruBoy)} m`], [c('Boru cinsi', 'Pipe material', 'Rohrmaterial'), adli(MALZEME, g.malzeme)], [c('Dirsek', 'Elbows', 'Bögen'), `${t(g.dirsek90)} × 90°, ${t(g.dirsek45)} × 45°, ${adli(DIRSEK, g.dirsekTipi)}`],
        [c('Ek parça K, filtre, diğer kayıp', 'Extra K, filter, other loss', 'Zusatz-K, Filter, sonst. Verlust'), `${t(g.ekK)}, ${t(g.filtre)} mbar, ${t(g.ekKayip)} mbar`], [c('Bıçak sayısı × giriş', 'Knives × inlets', 'Luftmesser × Eintritte'), `${t(g.bicakSayisi)} × ${t(g.girisSayisi)}`], [c('Ağız', 'Slot', 'Spalt'), `${t(g.agizBoy)} × ${t(g.agizAcik)} mm`], [c('Ağız biçimi', 'Slot shape', 'Spaltform'), `${adli(AGIZ, g.agizTipi)}, Cd ${t(g.cd)}`], [c('Parçaya uzaklık', 'Distance to part', 'Abstand zum Teil'), `${t(g.mesafe)} mm`],
        ...(g.kolCap || g.kolBoy ? [[c('Kollar', 'Branches', 'Abzweige'), `Ø${t(g.kolCap || g.boruCap)} mm, ${t(g.kolBoy)} m, ${t(g.kolDirsek)} × 90°`]] : [])] },
      { tur: 'uyari', baslik: c('Uyarılar ve bilgiler', 'Warnings and notes', 'Warnungen und Hinweise'), liste: r.uyarilar.map((u) => ({ ne: u.tur, yazi: u.metin })) },
      { tur: 'grafik', baslik: v.blower ? c('Blower ve sistem eğrisi', 'Blower and system curve', 'Gebläse- und Anlagenkennlinie') : c('Sistem eğrisi', 'System curve', 'Anlagenkennlinie'), xAd: c('Emiş debisi (m³/h)', 'Intake flow (m³/h)', 'Ansaugvolumenstrom (m³/h)'), yAd: c('Basınç (mbar)', 'Pressure (mbar)', 'Druck (mbar)'), enX: v.sistem.at(-1)[0], enY: Math.max(v.cal.p * 1.25, ...(v.blower || []).map((x) => x[1])),
        seriler: [...(v.blower ? [{ ad: 'Blower', renk: '#d00000', noktalar: v.blower }] : []), { ad: c('Sistem', 'System', 'Anlage'), renk: '#2a78d6', kesik: true, noktalar: v.sistem }], nokta: { x: v.cal.q, y: v.cal.p, ad: c('Çalışma noktası', 'Operating point', 'Betriebspunkt') } },
      { tur: 'tablo', baslik: c('Basınç dağılımı', 'Pressure distribution', 'Druckverteilung'), basliklar: ['', 'mbar', '%'], satirlar: [...r.kayiplar.map((x) => [adli(KAYIP, x.kimlik), o(x.mbar), n((x.mbar / r.basinc) * 100)]), [c('Toplam', 'Total', 'Gesamt'), o(r.basinc), n(100)]], kalin: r.kayiplar.length },
      { tur: 'not', baslik: c('Yöntem', 'Method', 'Verfahren'), satirlar: [
        c('Boru: sıkıştırılabilir akış, Colebrook-White. Ağız: izentropik akış, ses hızı sınırıyla. Parçadaki hız: düz jetin yavaşlama yasası (Gutmark ve Wygnanski, 1976). Boruda soğuma yok sayılır.', 'Pipes: compressible flow with Colebrook-White friction. Slot: isentropic flow with sonic limit. Velocity at the part: plane jet decay (Gutmark and Wygnanski, 1976). Cooling along the pipe is neglected.', 'Rohr: kompressible Strömung mit Colebrook-White. Spalt: isentrope Strömung mit Schallgrenze. Geschwindigkeit am Teil: Abklinggesetz des ebenen Freistrahls (Gutmark und Wygnanski, 1976). Abkühlung im Rohr ist vernachlässigt.'),
        ...(!hedef && kat ? [c(`Blower eğrisi: Elektror 1SD/2SD kataloğu 9703404, s. ${kat.sayfa}, tolerans ±%10.`, `Blower curve: Elektror 1SD/2SD catalogue 9703404, p. ${kat.sayfa}, tolerance ±10 %.`, `Gebläsekennlinie: Elektror-Katalog 1SD/2SD 9703404, S. ${kat.sayfa}, Toleranz ±10 %.`)] : [])] }
    ]
  };
}
