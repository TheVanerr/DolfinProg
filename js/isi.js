/* Isıtma ve Enerji: tanklar, yalıtım ve çalışma girilir; rezistans gücü, ısınma süresi ve günlük elektrik yazarken hesaplanır. Formüller js/isihesap.js */

import { h } from './arac.js';
import { grafik, s } from './cizim.js';
import { sayici } from './dil.js';
import { deger, hesapSayfasi, uyariKutusu } from './hesapsayfa.js';
import { BASLANGIC, denemeler, girdiler, hesapla, isinmaEgrisi, sureYaz, TANK_EN, uyarilar } from './isihesap.js';
import { isiRaporu, KALEM } from './raporisi.js';

const n = sayici('tr');
const para = (v, g) => `${n(v, 0)} ${g.para}`;

/* ── Şema: su dolu tanklar, içlerinde rezistans ── */

function sema(g, r) {
  const en = 560 / r.tanklar.length;
  return s('svg', { viewBox: '0 0 560 190', class: 'sema', role: 'img', 'aria-label': r.tanklar.map((t, i) => `Tank ${i + 1}: ${n(t.hacim, 0)} litre, ${n(t.sicak, 0)} derece, ${n(t.kullanilan)} kilovat`).join('. ') },
    r.tanklar.map((t, i) => {
      const gen = Math.min(260, en - 24);
      const x = i * en + (en - gen) / 2;
      const o = x + gen / 2;
      const zik = Array.from({ length: 9 }, (_, k) => `${k ? 'L' : 'M'}${(x + 20 + ((gen - 40) * k) / 8).toFixed(1)} ${k % 2 ? 128 : 144}`).join('');
      return [s('rect', { class: 's-su', x: x + 2, y: 46, width: gen - 4, height: 112 }), s('path', { class: 's-govde', d: `M${x} ${g.yuzey === 'acik' ? 26 : 30}V160H${x + gen}V${g.yuzey === 'acik' ? 26 : 30}${g.yuzey === 'acik' ? '' : 'Z'}` }), s('path', { class: 's-isitici', d: zik }),
        s('text', { x: o, y: 80, 'text-anchor': 'middle', class: 's-deger' }, `${n(t.sicak, 0)} °C`), s('text', { x: o, y: 98, 'text-anchor': 'middle' }, `${n(t.hacim, 0)} L`), s('text', { x: o, y: 182, 'text-anchor': 'middle', class: 's-deger' }, `${n(t.kullanilan)} kW`)];
    }).flat());
}

/* ── Form ve sonuç ── */

function form(a) {
  const { bolum, alanlar, sayi, secim, taslak } = a;
  const tank = Math.min(TANK_EN, Number(taslak.tank) || 1);
  return [
    bolum('Tanklar', 'tank', alanlar(secim('Tank sayısı', 'tank', Array.from({ length: TANK_EN }, (_, i) => [String(i + 1), String(i + 1)]), a.yenile), sayi('Su yüksekliği (mm)', 'yukseklik'), secim('Tankların üstü', 'yuzey', [['kapali', 'Kapalı'], ['acik', 'Açık su yüzeyi']])),
      Array.from({ length: tank }, (_, i) => alanlar(sayi(`Tank ${i + 1} suyu (L)`, `hacim${i + 1}`), sayi('Sıcaklık (°C)', `sicak${i + 1}`), sayi('Rezistans (kW)', `guc${i + 1}`))),
      h('p', { class: 'ipucu-yazi' }, 'Rezistansı bilmiyorsanız boş bırakın, gereken güç kullanılır.')),
    bolum('Isınma', 'isi', alanlar(sayi('İstenen ısınma süresi (saat)', 'sure'), sayi('Doldurulan suyun sıcaklığı (°C)', 'soguk'), sayi('Ortam sıcaklığı (°C)', 'ortam'), sayi('Yedek güç (%)', 'yedek'))),
    bolum('Yalıtım ve kabin', 'kapak', alanlar(secim('Yalıtım cinsi', 'yalitim', [['tas', 'Taş yünü'], ['pu', 'Poliüretan köpük']]), sayi('Tank yalıtımı (mm)', 'kalinlik'), sayi('Isınan kabin yüzeyi (m²)', 'kabin'), sayi('Kabin yalıtımı (mm)', 'kabinKalinlik')), h('p', { class: 'ipucu-yazi' }, 'Yalıtım yoksa 0 yazın.')),
    bolum('Çalışırken', 'saat', alanlar(sayi('Parça ve sepet (kg/saat)', 'parca'), secim('Malzeme', 'malzeme', [['celik', 'Çelik'], ['paslanmaz', 'Paslanmaz çelik'], ['dokum', 'Dökme demir'], ['aluminyum', 'Alüminyum'], ['pirinc', 'Pirinç, bakır']]), sayi('Parçanın giriş sıcaklığı (°C)', 'parcaSicak'), sayi('Eklenen su (L/saat)', 'ekSu'), sayi('Buhar emiş fanı (m³/h, ortalama)', 'emis'), sayi('Emilen havanın sıcaklığı (°C)', 'emisSicak')),
      h('p', { class: 'ipucu-yazi' }, 'Fan sürekli çalışmıyorsa ortalamasını yazın: saatte 10 dakika çalışan 600 m³/h fan için 100.')),
    bolum('Elektrik', 'tablo', alanlar(sayi('Günde çalışma (saat)', 'saat'), sayi('Yılda çalışma günü', 'gun'), sayi('Pompa, blower, kurutma (kW, ortalama)', 'diger'), sayi('Elektrik fiyatı (kWh başına)', 'fiyat'), secim('Para birimi', 'para', [['TL', 'TL'], ['EUR', 'EUR'], ['USD', 'USD']]), sayi('Şebeke gerilimi (V, üç faz)', 'gerilim')))
  ];
}

function sonuc(taslak) {
  const { g, hatalar } = girdiler(taslak);
  if (hatalar.length) return { kutular: [uyariKutusu(hatalar.map((yazi) => ({ ne: 'uyari', yazi })))], canli: [h('span', {}, hatalar[0])], neden: hatalar[0] };
  const r = hesapla(g);
  const e = isinmaEgrisi(g, r);
  const grafikKutu = h('div', {});
  const satir = (...x) => h('tr', {}, x.map((v, i) => h(i ? 'td' : 'th', {}, v)));
  return {
    kutular: [
      h('section', { class: 'bolum ozet-kutu' },
        h('div', { class: 'iki-ana' }, h('div', { class: 'ana-deger' }, h('span', {}, 'Gereken rezistans, toplam'), h('strong', {}, n(r.gereken), h('small', {}, ' kW'))),
          h('div', { class: 'ana-deger' }, h('span', {}, 'Günlük elektrik'), h('strong', {}, n(r.gunluk, 0), h('small', {}, ' kWh')))),
        h('p', { class: 'karisim' }, 'Soğuk sudan ısınma ', h('b', {}, r.isinir ? sureYaz(r.ilk) : 'tamamlanmaz'), ` (${n(r.kullanilan)} kW ile).`, r.maliyet !== null && [' Elektrik: günde ', h('b', {}, para(r.maliyet, g)), ', yılda ', h('b', {}, para(r.maliyet * g.gun, g)), '.']),
        h('div', { class: 'degerler' }, deger('Çalışırken çekilen', `${n(r.calisma)} kW`, 'yalnız ısıtma'), deger('Sabah ısınması', sureYaz(r.isinir ? r.sabahSure : null), r.isinir ? `${n(Math.min(...r.sabah), 0)} °C'den` : ''), deger('İlk dolumda ısınma', `${n(r.ilkEnerji)} kWh`),
          deger('Isıtma, günde', r.isinir ? `${n(r.sabahEnerji + r.calismaEnerji, 0)} kWh` : '–'), deger('Diğer, günde', `${n(r.digerEnerji, 0)} kWh`, 'pompa, blower, kurutma'), deger('Akım, hepsi açıkken', `${n(r.akim, 0)} A`, `üç faz ${n(g.gerilim, 0)} V`))),
      uyariKutusu(uyarilar(g, r)),
      h('section', { class: 'bolum' }, sema(g, r)),
      h('section', { class: 'bolum' }, h('h2', {}, 'Tank tank'), h('div', { class: 'tablo-kay' }, h('table', { class: 'secenekler' }, h('thead', {}, h('tr', {}, ['', 'Gereken', 'Çalışırken', 'Isınma'].map((x) => h('th', {}, x)))), h('tbody', {}, r.tanklar.map((t, i) => satir([`Tank ${i + 1}`, h('span', {}, t.guc === null ? 'rezistans yazılmadı' : `rezistans ${n(t.guc)} kW`)], `${n(t.gereken)} kW`, `${n(t.calisma)} kW`, sureYaz(t.ilk))))))),
      h('section', { class: 'bolum' }, h('h2', {}, 'Su nasıl ısınıyor?'), grafikKutu),
      h('section', { class: 'bolum' }, h('h2', {}, 'Çalışırken ısı nereye gidiyor?'), h('table', { class: 'kayip' }, h('tbody', {}, r.kayiplar.filter((k) => k.kw > 0).map((k) => { const i = h('i', {}); i.style.width = `${Math.max(1, k.oran * 100)}%`; return h('tr', {}, h('th', {}, KALEM[k.kimlik][0]), h('td', { class: 'cubuk-hucre' }, i), h('td', {}, `${n(k.kw)} kW`), h('td', {}, `%${n(k.oran * 100, 0)}`)); }), h('tr', { class: 'toplam' }, h('th', {}, 'Toplam'), h('td', {}), h('td', {}, `${n(r.calisma)} kW`), h('td', {}, '%100'))))),
      r.isinir && h('section', { class: 'bolum' }, h('h2', {}, 'Tek bir şey değişse?'), h('div', { class: 'tablo-kay' }, h('table', { class: 'secenekler' }, h('thead', {}, h('tr', {}, ['Değişiklik', 'Günde', 'Fark'].map((x) => h('th', {}, x)))), h('tbody', {}, denemeler(g).map((d) => satir(d.ad, d.gunluk === null ? '–' : `${n(d.gunluk, 0)} kWh`, d.fark === null ? '–' : `${d.fark > 0 ? '+' : '−'}${n(Math.abs(d.fark), 0)} kWh`))))))
    ],
    neden: '', canli: [h('span', {}, 'Rezistans'), h('b', {}, `${n(r.gereken)} kW`), h('span', {}, r.gunluk === null ? 'ısınmıyor' : `${n(r.gunluk, 0)} kWh/gün`)],
    sonra: () => grafik(grafikKutu, { seriler: [{ ad: `Tank ${e.sira + 1}${g.tanklar.length > 1 ? ' (en yavaşı)' : ''}`, sinif: 'pompa', noktalar: e.noktalar }, { ad: 'Hedef sıcaklık', sinif: 'hat', noktalar: [[0, e.hedef], [e.en, e.hedef]] }], nokta: r.tanklar[e.sira].ilk === null ? null : { x: r.tanklar[e.sira].ilk, y: e.hedef, ad: 'Hazır' },
      xAd: 'Süre (saat)', yAd: 'Su sıcaklığı (°C)', enX: e.en, enY: e.hedef, etiket: `Suyun ısınması: ${sureYaz(r.tanklar[e.sira].ilk)}`,
      yaz: (x) => { const p = e.noktalar.find(([t]) => t >= x) || e.noktalar.at(-1); return `${sureYaz(x)}: ${n(p[1], 0)} °C`; } })
  };
}

export const hesapSayfasiAc = (kok) => hesapSayfasi(kok, {
  ad: 'isi', baslik: 'Isıtma ve Enerji', aciklama: 'Tankları ve çalışmayı girin; rezistans gücünü, ısınma süresini ve elektrik tüketimini görün', baslangic: BASLANGIC, form, sonuc,
  dipnot: 'Kuramsal hesaptır. Hava akımı, sac köprüler ve kabinin gerçek sıcaklığı sonucu değiştirir; ilk makinede sayaçla ölçüp karşılaştırın. Kurutma ısıtıcısı ayrıca hesaplanmaz, ortalama gücünü siz yazarsınız.',
  rapor: (taslak, dil) => { const { g } = girdiler(taslak); return isiRaporu({ g, r: hesapla(g) }, dil); }
});
