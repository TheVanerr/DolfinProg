/* Kayıtlardan Excel. Hem uygulamada (Excel'e aktar) hem kapıda (haftalık aktarım) çalışır: araclar/kur.js bu dosyayı
   "export" sözcüklerini atarak betiğe Tablo.gs adıyla ekler. Bu yüzden ES2019 ile sınırlıdır, dışarıdan bir şey almaz
   ve adlar _ ile biter. */

const SU_ = { sebeke: 'Şebeke', aritilmis: 'Arıtılmış' };
/* Seçeneklerin adları: [Türkçe, İngilizce, Almanca] */
export const KURUTMA_ = { normal: ['Normal', 'Standard', 'Standard'], vakum: ['Vakum', 'Vacuum', 'Vakuum'], hava: ['Hava üflemeli', 'Hot air blowing', 'Heißluft'] };
export const MALZEME_ = { celik: ['Çelik', 'Steel', 'Stahl'], paslanmaz: ['Paslanmaz', 'Stainless steel', 'Edelstahl'], dokum: ['Döküm', 'Cast iron', 'Gusseisen'], aluminyum: ['Alüminyum', 'Aluminium', 'Aluminium'], pirinc: ['Pirinç, bakır', 'Brass, copper', 'Messing, Kupfer'], kaplamali: ['Kaplamalı, boyalı', 'Coated, painted', 'Beschichtet, lackiert'], plastik: ['Plastik', 'Plastic', 'Kunststoff'] };
export const KIR_ = { yag: ['Yağ', 'Oil', 'Öl'], gres: ['Gres', 'Grease', 'Fett'], talas: ['Talaş, çapak', 'Chips, burrs', 'Späne, Grate'], tuz: ['Tuz kaplama', 'Salt coating', 'Salzschicht'], pas: ['Pas', 'Rust', 'Rost'], toz: ['Toz', 'Dust', 'Staub'], macun: ['Taşlama, polisaj artığı', 'Grinding, polishing residue', 'Schleif-, Polierreste'] };
export const KUSUR_ = { yok: ['Kusur yok', 'No defects', 'Keine Mängel'], yag: ['Yağ kaldı', 'Oil remains', 'Ölreste'], capak: ['Talaş, çapak kaldı', 'Chips remain', 'Spänereste'], ic: ['İç kısım kirli', 'Inside not clean', 'Innen nicht sauber'], suLekesi: ['Su lekesi', 'Water spots', 'Wasserflecken'], sicaklikLekesi: ['Sıcaklık lekesi', 'Heat stains', 'Anlauffarben'], kurumadi: ['Tam kurumadı', 'Not fully dry', 'Nicht ganz trocken'], gollenme: ['Su göllendi', 'Water pooling', 'Wasseransammlung'] };
const SONUC_ = { uygun: 'Uygun', kismen: 'Kısmen uygun', degil: 'Uygun değil' };

/** Sayıysa sayı, değilse yazı: Excel'de toplanabilsin */
function sayi_(v) {
  if (v === undefined || v === null || v === '') return '';
  const n = Number(String(v).replace(',', '.'));
  return isNaN(n) ? String(v) : n;
}
function yuvarla_(n) { return Math.round(n * 100) / 100; }
/** "2026-03-06T10:21" → "06.03.2026 10:21" */
function tarih_(t) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?/.exec(t || '');
  return m ? m[3] + '.' + m[2] + '.' + m[1] + (m[4] ? ' ' + m[4] : '') : '';
}

/** Tankın kimyasal ve su hacmi (litre); hacim ya da oran yazılmamışsa null */
export function karisim_(tank) {
  const hacim = sayi_(tank.hacim);
  const oran = sayi_(tank.oran);
  if (typeof hacim !== 'number' || typeof oran !== 'number') return null;
  return { kimyasal: yuvarla_(hacim * oran / 100), su: yuvarla_(hacim * (100 - oran) / 100) };
}

/** Konveyörde banyoda kalma süresi (dk): bölge boyu / bant hızı; hesaplanamıyorsa null */
export function sureHesap_(tank, surum) {
  const boy = sayi_(tank.bolge);
  const hiz = sayi_(surum.bantHiz);
  return typeof boy === 'number' && typeof hiz === 'number' && boy > 0 && hiz > 0 ? yuvarla_(boy / hiz) : null;
}
function secimAdlari_(v, liste) {
  return String(v || '').split(',').filter(Boolean).map(function (k) { return liste[k] ? liste[k][0] : k; }).join('; ');
}

/** Silinmemiş sürümler, numara sırasıyla */
export function surumler_(kayit) {
  return (kayit.surumler || []).filter(function (s) { return !s.silindi; })
    .sort(function (a, b) { return (a.no - b.no) || (a.id < b.id ? -1 : 1); });
}

/** @returns [{ ad, basliklar: [[yazı, genişlik]…], satirlar: [[…]…] }] */
export function tablolar_(kayitlar) {
  const testler = [];
  const tanklar = [];
  const dosyalar = [];
  kayitlar.filter(function (k) { return k.uygulama === 'yikama' && !k.silindi; })
    .sort(function (a, b) { return String(b.olusturma).localeCompare(String(a.olusturma)); })
    .forEach(function (k) {
      const adlar = {};
      surumler_(k).forEach(function (s) {
        const kim = [k.firma, k.model, 'V' + s.no, tarih_(s.tarih)];
        adlar[s.id] = 'V' + s.no;
        testler.push(kim.concat([k.makineTipi, k.testTipi, (s.tanklar || []).length, SONUC_[s.sonuc] || '', sayi_(s.murekkep), sayi_(s.kirlilik), sayi_(s.partikul),
          sayi_(s.hedef), sayi_(s.yikanan), sayi_(s.kurutmaSicaklik), sayi_(s.kurutmaSure), secimAdlari_(s.kurutmaTipi, KURUTMA_),
          sayi_(s.tamburHz), sayi_(s.tamburDevir), sayi_(s.sepetHz), sayi_(s.sepetDevir), sayi_(s.bantHiz), sayi_(s.basinc), sayi_(s.vibrasyon), sayi_(s.kgSaat),
          s.parcaAd || '', secimAdlari_(s.parcaMalzeme, MALZEME_), sayi_(s.parcaGram), s.parcaOlcu || '', s.parcaDelik === 'evet' ? 'Var' : '', secimAdlari_(s.kir, KIR_), secimAdlari_(s.kusur, KUSUR_), sayi_(s.sinirMurekkep), s.notlar || '']));
        (s.tanklar || []).forEach(function (t, i) {
          const c = karisim_(t);
          tanklar.push(kim.concat([i + 1, t.kimyasal || '', sayi_(t.sicaklik), sayi_(t.hacim), sayi_(t.oran), c ? c.kimyasal : '', c ? c.su : '', SU_[t.su] || t.su || '', sayi_(t.sure) === '' ? (sureHesap_(t, s) || '') : sayi_(t.sure), sayi_(t.bolge)]));
        });
      });
      (k.fotograflar || []).filter(function (f) { return !f.silindi && (!f.surumId || adlar[f.surumId]); }).forEach(function (f) {
        dosyalar.push([k.firma, k.model, adlar[f.surumId] || '', tarih_(f.olusturma), { once: 'Önce', sonra: 'Sonra' }[f.asama] || '', f.ad || '', f.drive ? 'https://drive.google.com/file/d/' + f.drive + '/view' : 'henüz gönderilmedi']);
      });
    });
  const kimlik = [['Firma', 26], ['Makine modeli', 20], ['Sürüm', 8], ['Tarih', 17]];
  return [
    { ad: 'Testler', satirlar: testler, basliklar: kimlik.concat([['Makine tipi', 12], ['Test tipi', 17], ['Tank sayısı', 11], ['Sonuç', 14], ['Mürekkep testi (mN/m)', 14], ['Kalan kir (mg)', 11], ['En büyük partikül (µm)', 14],
      ['Hedef parça', 11], ['Yıkanan parça', 11], ['Kurutma (°C)', 11], ['Kurutma (dk)', 11], ['Kurutma tipi', 14], ['Tambur (Hz)', 10], ['Tambur (dev/dk)', 11], ['Sepet (Hz)', 10], ['Sepet (dev/dk)', 11], ['Bant hızı (m/dk)', 11], ['Püskürtme (bar)', 11], ['Vibrasyon (s)', 11], ['Yükleme (kg/saat)', 11],
      ['Parça', 28], ['Malzeme', 16], ['Parça ağırlığı (g)', 11], ['Parça ölçüsü', 18], ['Kör delik', 10], ['Kir', 24], ['Göz kontrolü', 28], ['İstenen mürekkep (mN/m)', 14], ['Notlar', 70]]) },
    { ad: 'Tanklar', satirlar: tanklar, basliklar: kimlik.concat([['Tank no', 9], ['Kimyasal', 24], ['Sıcaklık (°C)', 12], ['Hacim (L)', 10], ['Oran (%)', 10], ['Kimyasal (L)', 12], ['Su (L)', 10], ['Su tipi', 12], ['Süre (dk)', 10], ['Bölge boyu (m)', 10]]) },
    { ad: 'Fotoğraf ve dosyalar', satirlar: dosyalar, basliklar: [['Firma', 26], ['Makine modeli', 20], ['Sürüm', 8], ['Eklendi', 13], ['Yıkama', 9], ['Dosya', 34], ['Google Drive', 62]] }
  ];
}

function xml_(s) {
  return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/g, function (c, i, t) {
    // Emoji iki yarım karakterdir: çiftler kalır, tek kalan yarım atılır (Excel dosyayı bozuk sayardı)
    const k = c.charCodeAt(0);
    const once = i > 0 ? t.charCodeAt(i - 1) : 0;
    const sonra = i + 1 < t.length ? t.charCodeAt(i + 1) : 0;
    if (k >= 0xd800 && k <= 0xdbff && sonra >= 0xdc00 && sonra <= 0xdfff) return c;
    if (k >= 0xdc00 && k <= 0xdfff && once >= 0xd800 && once <= 0xdbff) return c;
    return '';
  }).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/** 1 → A, 27 → AA */
function sutun_(n) {
  let s = '';
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + (k - 1) % 26) + s;
  return s;
}

/** Excel dosyasının (zip) içindekiler: [{ yol, metin }] */
export function xlsxParcalari_(tablolar) {
  const BAS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ANA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const ILISKI = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PAKET = 'http://schemas.openxmlformats.org/package/2006';
  const TUR = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const hucre = function (v, r, c, bicim) {
    const yer = ' r="' + sutun_(c + 1) + (r + 1) + '" s="' + bicim + '"';
    if (v === '' || v === null || v === undefined) return '<c' + yer + '/>';
    if (typeof v === 'number') return '<c' + yer + '><v>' + v + '</v></c>';
    return '<c' + yer + ' t="inlineStr"><is><t xml:space="preserve">' + xml_(String(v).slice(0, 32000)) + '</t></is></c>';
  };
  const satir = function (l, r, bicim) { return '<row r="' + (r + 1) + '">' + l.map(function (v, c) { return hucre(v, r, c, bicim); }).join('') + '</row>'; };
  const parcalar = [
    { yol: '[Content_Types].xml', metin: BAS + '<Types xmlns="' + PAKET + '/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + TUR + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + TUR + 'styles+xml"/>' +
      tablolar.map(function (t, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + TUR + 'worksheet+xml"/>'; }).join('') + '</Types>' },
    { yol: '_rels/.rels', metin: BAS + '<Relationships xmlns="' + PAKET + '/relationships"><Relationship Id="rId1" Type="' + ILISKI + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { yol: 'xl/workbook.xml', metin: BAS + '<workbook xmlns="' + ANA + '" xmlns:r="' + ILISKI + '"><sheets>' +
      tablolar.map(function (t, i) { return '<sheet name="' + xml_(t.ad) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
    { yol: 'xl/_rels/workbook.xml.rels', metin: BAS + '<Relationships xmlns="' + PAKET + '/relationships">' +
      tablolar.map(function (t, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + ILISKI + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rId' + (tablolar.length + 1) + '" Type="' + ILISKI + '/styles" Target="styles.xml"/></Relationships>' },
    // Biçim 1: başlık (kırmızı üstüne beyaz) · 2: satır
    { yol: 'xl/styles.xml', metin: BAS + '<styleSheet xmlns="' + ANA + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD00000"/></patternFill></fill></fills>' +
      '<borders count="2"><border/><border><left/><right/><top/><bottom style="thin"><color rgb="FFD3D7DE"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>' +
      '<cellXfs count="3"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
      '<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
  ];
  tablolar.forEach(function (t, i) {
    parcalar.push({ yol: 'xl/worksheets/sheet' + (i + 1) + '.xml', metin: BAS + '<worksheet xmlns="' + ANA + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + t.basliklar.map(function (b, c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + b[1] + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' +
      satir(t.basliklar.map(function (b) { return b[0]; }), 0, 1) + t.satirlar.map(function (l, r) { return satir(l, r + 1, 2); }).join('') +
      '</sheetData><autoFilter ref="A1:' + sutun_(t.basliklar.length) + (t.satirlar.length + 1) + '"/></worksheet>' });
  });
  return parcalar;
}
