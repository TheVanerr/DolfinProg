/* Sıkıştırmasız zip: tarayıcıda Excel dosyası yazmak için yeter, dış kitaplık gerekmez */

const TABLO = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLO[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** @param parcalar [{ yol, metin }] · @returns Uint8Array */
export function zipYaz(parcalar) {
  const kod = new TextEncoder();
  const govde = [];
  const dizin = [];
  let yer = 0;
  const baslik = (imza, alanlar) => {
    const b = new DataView(new ArrayBuffer(4 + alanlar.reduce((t, [, n]) => t + n, 0)));
    b.setUint32(0, imza, true);
    let i = 4;
    for (const [v, n] of alanlar) { if (n === 2) b.setUint16(i, v, true); else b.setUint32(i, v, true); i += n; }
    return new Uint8Array(b.buffer);
  };
  for (const { yol, metin } of parcalar) {
    const ad = kod.encode(yol);
    const veri = kod.encode(metin);
    // sürüm, bayrak (UTF-8 ad), yöntem, saat, tarih (1.1.2020), crc, boylar, ad boyu, ek boyu
    const ortak = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5021, 2], [crc(veri), 4], [veri.length, 4], [veri.length, 4], [ad.length, 2], [0, 2]];
    const yerel = baslik(0x04034b50, ortak);
    dizin.push(baslik(0x02014b50, [[20, 2], ...ortak, [0, 2], [0, 2], [0, 2], [0, 4], [yer, 4]]), ad);
    govde.push(yerel, ad, veri);
    yer += yerel.length + ad.length + veri.length;
  }
  const dizinBoy = dizin.reduce((t, b) => t + b.length, 0);
  const n = parcalar.length;
  const hepsi = [...govde, ...dizin, baslik(0x06054b50, [[0, 2], [0, 2], [n, 2], [n, 2], [dizinBoy, 4], [yer, 4], [0, 2]])];
  const cikti = new Uint8Array(yer + dizinBoy + 22);
  let i = 0;
  for (const b of hepsi) { cikti.set(b, i); i += b.length; }
  return cikti;
}
