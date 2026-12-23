/* Isıtma ve enerji hesabının raporu, üç dilde. Düzen js/rapor.js */

import { sayici, secici } from './dil.js';
import { denemeler, isinmaEgrisi, sureYaz, uyarilar } from './isihesap.js';

/** Isının gittiği yerler: [tr, en, de] */
export const KALEM = { yuzey: ['Su yüzeyi', 'Water surface', 'Wasseroberfläche'], duvar: ['Tank duvarları', 'Tank walls', 'Tankwände'], kabin: ['Kabin yüzeyi', 'Cabin surface', 'Kabinenoberfläche'], parca: ['Parça ve sepet', 'Parts and basket', 'Teile und Korb'], su: ['Eklenen su', 'Make-up water', 'Nachspeisewasser'], emis: ['Buhar emişi', 'Steam exhaust', 'Dampfabsaugung'] };
const MALZEME = { celik: ['çelik', 'steel', 'Stahl'], paslanmaz: ['paslanmaz çelik', 'stainless steel', 'Edelstahl'], dokum: ['dökme demir', 'cast iron', 'Gusseisen'], aluminyum: ['alüminyum', 'aluminium', 'Aluminium'], pirinc: ['pirinç, bakır', 'brass, copper', 'Messing, Kupfer'] };

export function isiRaporu({ g, r }, dil) {
  const c = secici(dil);
  const n = sayici(dil);
  const t = (v) => n(v, 2, true);
  const sure = (v) => sureYaz(v, dil);
  const e = isinmaEgrisi(g, r);
  const yalitim = (mm) => (mm > 0 ? `${t(mm)} mm ${g.yalitim === 'pu' ? c('poliüretan', 'polyurethane', 'Polyurethan') : c('taş yünü', 'mineral wool', 'Mineralwolle')}` : c('yok', 'none', 'keine'));
  const para = (v) => `${n(v, 0)} ${g.para}`;
  const kwh = (v, b = 0) => (v === null ? '–' : `${n(v, b)} kWh`);
  const en = r.tanklar[e.sira];
  return {
    baslik: c('Isıtma ve Enerji Hesabı', 'Heating and Energy Calculation', 'Heiz- und Energieberechnung'),
    bolumler: [
      { tur: 'ozet', degerler: [{ ad: c('Gereken ısıtıcı gücü, toplam', 'Required heating power, total', 'Erforderliche Heizleistung, gesamt'), deger: n(r.gereken), birim: 'kW' }, { ad: c('Soğuk sudan ısınma süresi', 'Heat-up time from cold water', 'Aufheizzeit ab Kaltwasser'), deger: sure(r.ilk), birim: '' }, { ad: c('Günlük elektrik tüketimi', 'Daily electricity consumption', 'Täglicher Stromverbrauch'), deger: r.gunluk === null ? '–' : n(r.gunluk, 0), birim: r.gunluk === null ? '' : 'kWh' }],
        alt: r.maliyet === null ? '' : c(`Elektrik maliyeti: günde ${para(r.maliyet)}, yılda ${para(r.maliyet * g.gun)}`, `Electricity cost: ${para(r.maliyet)} per day, ${para(r.maliyet * g.gun)} per year`, `Stromkosten: ${para(r.maliyet)} pro Tag, ${para(r.maliyet * g.gun)} pro Jahr`) },
      { tur: 'bilgi', baslik: c('Sonuçlar', 'Results', 'Ergebnisse'), satirlar: [
        [c('Isınma süresinde kullanılan güç', 'Power used for heat-up time', 'Leistung für die Aufheizzeit'), `${n(r.kullanilan)} kW`], [c('Çalışırken ısıtma gücü', 'Heating power in operation', 'Heizleistung im Betrieb'), `${n(r.calisma)} kW`], [c('İlk dolumu ısıtma', 'First fill heat-up', 'Erstaufheizung'), kwh(r.ilkEnerji, 1)], [c('Sabah su sıcaklığı', 'Water temperature in the morning', 'Wassertemperatur am Morgen'), r.isinir ? `${n(Math.min(...r.sabah), 0)} °C` : '–'], [c('Sabah ısınma süresi', 'Morning heat-up time', 'Aufheizzeit am Morgen'), r.isinir ? sure(r.sabahSure) : '–'],
        [c('Isıtma, günde', 'Heating per day', 'Heizung pro Tag'), kwh(r.isinir ? r.sabahEnerji + r.calismaEnerji : null)], [c('Pompa, blower, kurutma, günde', 'Pumps, blower, drying per day', 'Pumpen, Gebläse, Trocknung pro Tag'), kwh(r.digerEnerji)], [c('Yıllık tüketim', 'Annual consumption', 'Jahresverbrauch'), kwh(r.yillik)], [c('Akım, hepsi açıkken', 'Current, everything on', 'Strom, alles eingeschaltet'), `${n(r.akim, 0)} A (3~ ${t(g.gerilim)} V)`]] },
      { tur: 'tablo', baslik: c('Tanklar', 'Tanks', 'Tanks'), basliklar: [c('Tank', 'Tank', 'Tank'), c('Su (L)', 'Water (L)', 'Wasser (L)'), '°C', c('Takılı (kW)', 'Installed (kW)', 'Installiert (kW)'), c('Gereken (kW)', 'Required (kW)', 'Erforderlich (kW)'), c('Çalışırken (kW)', 'In operation (kW)', 'Im Betrieb (kW)'), c('Isınma', 'Heat-up', 'Aufheizen')],
        satirlar: r.tanklar.map((x, i) => [String(i + 1), t(x.hacim), t(x.sicak), x.guc === null ? '–' : t(x.guc), n(x.gereken), n(x.calisma), sure(x.ilk)]) },
      { tur: 'uyari', baslik: c('Uyarılar ve bilgiler', 'Warnings and notes', 'Warnungen und Hinweise'), liste: uyarilar(g, r, dil) },
      { tur: 'grafik', baslik: c(`Isınma, tank ${e.sira + 1}`, `Heat-up, tank ${e.sira + 1}`, `Aufheizen, Tank ${e.sira + 1}`), xAd: c('Süre (saat)', 'Time (h)', 'Zeit (h)'), yAd: c('Su sıcaklığı (°C)', 'Water temperature (°C)', 'Wassertemperatur (°C)'), enX: e.en, enY: e.hedef,
        seriler: [{ ad: c('Su sıcaklığı', 'Water temperature', 'Wassertemperatur'), renk: '#d00000', noktalar: e.noktalar }, { ad: c('Hedef', 'Target', 'Sollwert'), renk: '#2a78d6', kesik: true, noktalar: [[0, e.hedef], [e.en, e.hedef]] }], nokta: en.ilk === null ? null : { x: en.ilk, y: e.hedef, ad: c('Hazır', 'Ready', 'Bereit') } },
      { tur: 'tablo', baslik: c('Çalışırken ısı nereye gidiyor', 'Heat balance in operation', 'Wärmebilanz im Betrieb'), basliklar: ['', 'kW', '%'], satirlar: [...r.kayiplar.filter((k) => k.kw > 0).map((k) => [c(...KALEM[k.kimlik]), n(k.kw, 2), n(k.oran * 100, 0)]), [c('Toplam', 'Total', 'Summe'), n(r.calisma, 2), '100']], kalin: r.kayiplar.filter((k) => k.kw > 0).length },
      ...(r.isinir && denemeler(g, dil).length ? [{ tur: 'tablo', baslik: c('Tasarruf olanakları', 'Saving options', 'Einsparmöglichkeiten'), basliklar: [c('Değişiklik', 'Change', 'Änderung'), c('Günde (kWh)', 'Per day (kWh)', 'Pro Tag (kWh)'), c('Fark (kWh)', 'Difference (kWh)', 'Differenz (kWh)')], satirlar: denemeler(g, dil).map((d) => [d.ad, n(d.gunluk, 0), d.fark === null ? '–' : `${d.fark > 0 ? '+' : '-'}${n(Math.abs(d.fark), 0)}`]) }] : []),
      { tur: 'bilgi', baslik: c('Girilenler', 'Input data', 'Eingaben'), satirlar: [
        [c('Su yüksekliği', 'Water depth', 'Wasserhöhe'), `${t(g.yukseklik)} mm`], [c('Tankların üstü', 'Tank top', 'Tankoberseite'), g.yuzey === 'acik' ? c('açık su yüzeyi', 'open water surface', 'offene Wasserfläche') : c('kapalı', 'closed', 'geschlossen')], [c('Tank yalıtımı', 'Tank insulation', 'Tankdämmung'), yalitim(g.kalinlik)], [c('Isınan kabin yüzeyi', 'Heated cabin surface', 'Warme Kabinenfläche'), `${t(g.kabin)} m²`], [c('Kabin yalıtımı', 'Cabin insulation', 'Kabinendämmung'), yalitim(g.kabinKalinlik)], [c('Dolum suyu / ortam', 'Fill water / ambient', 'Füllwasser / Umgebung'), `${t(g.soguk)} / ${t(g.ortam)} °C`], [c('İstenen ısınma süresi', 'Desired heat-up time', 'Gewünschte Aufheizzeit'), sure(g.sure)],
        [c('Yedek güç', 'Power reserve', 'Leistungsreserve'), `${t(g.yedek)} %`], [c('Parça ve sepet', 'Parts and basket', 'Teile und Korb'), `${t(g.parca)} kg/h, ${c(...MALZEME[g.malzeme])}`], [c('Parça giriş sıcaklığı', 'Part inlet temperature', 'Eintrittstemperatur Teile'), `${t(g.parcaSicak)} °C`], [c('Eklenen su', 'Make-up water', 'Nachspeisewasser'), `${t(g.ekSu)} L/h`], [c('Buhar emişi, ortalama', 'Steam exhaust, average', 'Dampfabsaugung, Mittelwert'), g.emis > 0 ? `${t(g.emis)} m³/h, ${t(g.emisSicak)} °C` : c('yok', 'none', 'keine')], [c('Çalışma', 'Operation', 'Betrieb'), c(`${t(g.saat)} saat/gün, ${t(g.gun)} gün/yıl`, `${t(g.saat)} h/day, ${t(g.gun)} days/year`, `${t(g.saat)} h/Tag, ${t(g.gun)} Tage/Jahr`)], [c('Pompa, blower, kurutma', 'Pumps, blower, drying', 'Pumpen, Gebläse, Trocknung'), `${t(g.diger)} kW`]] },
      { tur: 'not', baslik: c('Yöntem', 'Method', 'Verfahren'), satirlar: [
        c('Isınma, kayıplar düşülerek sıcaklık boyunca toplanır. Yüzey ve duvar kaybı: Engineering ToolBox "Heat Loss from Open Water Tanks" tablosuna oturtulmuş bağıntı; durgun hava, yalıtımda %30 ısı köprüsü payı. Parçanın tank sıcaklığına çıktığı, emilen havanın doymuş olduğu varsayılır. Pompanın suya verdiği ısı sayılmaz.', 'Heat-up is integrated over temperature with losses deducted. Surface and wall losses: correlation fitted to the Engineering ToolBox table "Heat Loss from Open Water Tanks"; still air, 30 % thermal bridge allowance for insulation. Parts are assumed to reach tank temperature and exhaust air to be saturated. Heat added by the pumps is neglected.', 'Das Aufheizen wird unter Abzug der Verluste über die Temperatur integriert. Oberflächen- und Wandverluste: an die Tabelle "Heat Loss from Open Water Tanks" (Engineering ToolBox) angepasst; ruhende Luft, 30 % Wärmebrückenzuschlag bei Dämmung. Annahme: Teile erreichen Tanktemperatur, Abluft ist gesättigt. Wärmeeintrag der Pumpen ist vernachlässigt.')] }
    ]
  };
}
