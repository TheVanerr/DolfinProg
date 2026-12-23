/* Küçük PDF yazıcı: yazı (gömülü TrueType, seçilebilir metin), çizgi, kutu, daire, JPEG. Dış kitaplık yoktur.
   Ölçü birimi punto (1/72 inç), y yukarıdan aşağı sayılır, metinde y taban çizgisidir. */

const kod = new TextEncoder();
const A4 = [595.28, 841.89];
const s2 = (v) => String(Math.round(v * 100) / 100);
const renk = (r, son) => `${[1, 3, 5].map((i) => s2(parseInt(r.slice(i, i + 2), 16) / 255)).join(' ')} ${son}`;
const onalti = (n) => n.toString(16).toUpperCase().padStart(4, '0');
const utf16 = (m) => `<FEFF${Array.from({ length: m.length }, (_, i) => onalti(m.charCodeAt(i))).join('')}>`;

async function sikistir(bayt) {
  return new Uint8Array(await new Response(new Blob([bayt]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}

/** TrueType dosyasından gereken ölçüler: harf → çizim numarası, genişlik */
export function yaziTipi(bayt) {
  const d = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength);
  const t = {};
  for (let i = 0; i < d.getUint16(4); i += 1) { const y = 12 + i * 16; t[String.fromCharCode(...bayt.subarray(y, y + 4))] = d.getUint32(y + 8); }
  const birim = d.getUint16(t.head + 18);
  const kac = d.getUint16(t.hhea + 34);
  const o = (v) => Math.round((v * 1000) / birim);
  const en = (g) => o(d.getUint16(t.hmtx + Math.min(g, kac - 1) * 4));
  const harf = new Map();
  for (let i = 0; i < d.getUint16(t.cmap + 2); i += 1) {
    const c = t.cmap + d.getUint32(t.cmap + 8 + i * 8);
    if (d.getUint16(c) !== 4) continue;
    const n = d.getUint16(c + 6) / 2;
    for (let k = 0; k < n; k += 1) {
      const son = d.getUint16(c + 14 + k * 2);
      const ilk = d.getUint16(c + 16 + (n + k) * 2);
      const ek = d.getUint16(c + 16 + (2 * n + k) * 2);
      const yer = c + 16 + (3 * n + k) * 2;
      const kay = d.getUint16(yer);
      for (let u = ilk; u <= son && u < 0xffff; u += 1) { let g = kay ? d.getUint16(yer + kay + (u - ilk) * 2) : u; if (g || !kay) g = (g + ek) & 0xffff; if (g) harf.set(u, g); }
    }
    break;
  }
  return { bayt, harf, en, sayi: d.getUint16(t.maxp + 4), kutu: [36, 38, 40, 42].map((x) => o(d.getInt16(t.head + x))), ust: o(d.getInt16(t.hhea + 4)), alt: o(d.getInt16(t.hhea + 6)) };
}

/** @param tipler { normal, kalin }: yaziTipi() · resimler { ad: { veri: JPEG baytları, en, boy } } */
export function pdfYap({ tipler, resimler = {}, baslik = '', dil = 'tr' }) {
  const sayfalar = [];
  let c = null;
  const [EN, BOY] = A4;
  const Y = (y) => s2(BOY - y);
  const tip = (kalin) => (kalin ? tipler.kalin : tipler.normal);
  const cizimler = (m, f) => [...m].map((x) => f.harf.get(x.codePointAt(0)) ?? f.harf.get(63));
  const p = {
    EN, BOY,
    sayfa() { c = []; sayfalar.push(c); return sayfalar.length; },
    sayfaSec(i) { c = sayfalar[i]; },
    get sayfaSayisi() { return sayfalar.length; },
    genislik: (m, boy, kalin = false) => { const f = tip(kalin); return cizimler(m, f).reduce((t, g) => t + f.en(g), 0) * boy / 1000; },
    metin(x, y, m, { boy = 10, kalin = false, renk: r = '#1a1c21', hiza = 'sol' } = {}) {
      const g = p.genislik(m, boy, kalin);
      const x0 = hiza === 'sag' ? x - g : hiza === 'orta' ? x - g / 2 : x;
      c.push(`BT ${renk(r, 'rg')} /${kalin ? 'F2' : 'F1'} ${s2(boy)} Tf ${s2(x0)} ${Y(y)} Td <${cizimler(m, tip(kalin)).map(onalti).join('')}> Tj ET`);
      return g;
    },
    /** Kelimeden böler; satıra sığmayan tek kelime harften bölünür */
    bol(m, en, boy, kalin = false) {
      const satir = [];
      for (const parca of m.split('\n')) {
        let s = '';
        for (let k of parca.split(' ')) {
          while (p.genislik(k, boy, kalin) > en && k.length > 1) { let i = k.length - 1; while (i > 1 && p.genislik(k.slice(0, i), boy, kalin) > en) i -= 1; if (s) { satir.push(s); s = ''; } satir.push(k.slice(0, i)); k = k.slice(i); }
          const d = s ? `${s} ${k}` : k; if (s && p.genislik(d, boy, kalin) > en) { satir.push(s); s = k; } else s = d;
        }
        satir.push(s);
      }
      return satir;
    },
    kutu(x, y, en, boy, r) { c.push(`${renk(r, 'rg')} ${s2(x)} ${Y(y + boy)} ${s2(en)} ${s2(boy)} re f`); },
    yol(noktalar, { renk: r = '#000000', kalinlik = 1, kesik = '' } = {}) {
      if (noktalar.length < 2) return;
      c.push(`q ${renk(r, 'RG')} ${s2(kalinlik)} w 1 J 1 j [${kesik}] 0 d ${noktalar.map(([x, y], i) => `${s2(x)} ${Y(y)} ${i ? 'l' : 'm'}`).join(' ')} S Q`);
    },
    daire(x, y, r, dolgu, cevre) {
      const k = r * 0.5523;
      const n = (a, b) => `${s2(x + a)} ${Y(y + b)}`;
      c.push(`q ${renk(dolgu, 'rg')} ${cevre ? `${renk(cevre, 'RG')} 1.5 w ` : ''}${n(r, 0)} m ${n(r, k)} ${n(k, r)} ${n(0, r)} c ${n(-k, r)} ${n(-r, k)} ${n(-r, 0)} c ${n(-r, -k)} ${n(-k, -r)} ${n(0, -r)} c ${n(k, -r)} ${n(r, -k)} ${n(r, 0)} c ${cevre ? 'B' : 'f'} Q`);
    },
    resim(ad, x, y, en, boy) { c.push(`q ${s2(en)} 0 0 ${s2(boy)} ${s2(x)} ${Y(y + boy)} cm /${ad} Do Q`); },
    async bitir() {
      const nesne = []; // her biri bayt parçaları
      const ekle = (...a) => nesne.push(a);
      const akis = async (sozluk, veri, sik = true) => { const v = sik ? await sikistir(veri) : veri; ekle(`<<${sozluk}${sik ? '/Filter/FlateDecode' : ''}/Length ${v.length}>>\nstream\n`, v, '\nendstream'); return nesne.length; };
      ekle(`<</Type/Catalog/Pages 2 0 R/Lang(${dil})/ViewerPreferences<</DisplayDocTitle true>>>>`);
      ekle(''); // sayfa ağacı en sonda dolar
      const yazi = [];
      for (const [ad, f] of [['DolfinRapor', tipler.normal], ['DolfinRapor-Bold', tipler.kalin]]) {
        const dosya = await akis(`/Length1 ${f.bayt.length}`, f.bayt);
        ekle(`<</Type/FontDescriptor/FontName/${ad}/Flags 32/FontBBox[${f.kutu.join(' ')}]/ItalicAngle 0/Ascent ${f.ust}/Descent ${f.alt}/CapHeight 728/StemV ${ad.endsWith('Bold') ? 140 : 80}/FontFile2 ${dosya} 0 R>>`);
        ekle(`<</Type/Font/Subtype/CIDFontType2/BaseFont/${ad}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${dosya + 1} 0 R/CIDToGIDMap/Identity/W[0[${Array.from({ length: f.sayi }, (_, g) => f.en(g)).join(' ')}]]>>`);
        const ters = [...new Map([...f.harf].map(([u, g]) => [g, u]))];
        const bloklar = Array.from({ length: Math.ceil(ters.length / 100) }, (_, i) => ters.slice(i * 100, i * 100 + 100)).map((l) => `${l.length} beginbfchar\n${l.map(([g, u]) => `<${onalti(g)}> <${onalti(u)}>`).join('\n')}\nendbfchar`).join('\n');
        const uni = await akis('', kod.encode(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <</Registry(Adobe)/Ordering(UCS)/Supplement 0>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${bloklar}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
        ekle(`<</Type/Font/Subtype/Type0/BaseFont/${ad}/Encoding/Identity-H/DescendantFonts[${dosya + 2} 0 R]/ToUnicode ${uni} 0 R>>`);
        yazi.push(nesne.length);
      }
      const resim = [];
      for (const [ad, r] of Object.entries(resimler)) resim.push(`/${ad} ${await akis(`/Type/XObject/Subtype/Image/Width ${r.en}/Height ${r.boy}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, r.veri, false)} 0 R`);
      const cocuk = [];
      for (const l of sayfalar) {
        const icerik = await akis('', kod.encode(l.join('\n')));
        ekle(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${EN} ${BOY}]/Resources<</Font<</F1 ${yazi[0]} 0 R/F2 ${yazi[1]} 0 R>>${resim.length ? `/XObject<<${resim.join('')}>>` : ''}>>/Contents ${icerik} 0 R>>`);
        cocuk.push(`${nesne.length} 0 R`);
      }
      nesne[1] = [`<</Type/Pages/Kids[${cocuk.join(' ')}]/Count ${cocuk.length}>>`];
      ekle(`<</Title ${utf16(baslik)}/Creator(DolfinProg)>>`);
      const cikti = [];
      let boy = 0;
      const yaz = (v) => { const b = typeof v === 'string' ? kod.encode(v) : v; cikti.push(b); boy += b.length; };
      yaz('%PDF-1.7\n');
      yaz(new Uint8Array([37, 226, 227, 207, 211, 10])); // ikili dosya işareti
      const yer = nesne.map((n, i) => { const y = boy; yaz(`${i + 1} 0 obj\n`); n.forEach(yaz); yaz('\nendobj\n'); return y; });
      const xref = boy;
      yaz(`xref\n0 ${nesne.length + 1}\n0000000000 65535 f \n${yer.map((y) => `${String(y).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${nesne.length + 1}/Root 1 0 R/Info ${nesne.length} 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
      const son = new Uint8Array(boy);
      let i = 0;
      for (const b of cikti) { son.set(b, i); i += b.length; }
      return son;
    }
  };
  return p;
}
