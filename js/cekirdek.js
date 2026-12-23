/* Kayıtların ortak kuralları: kimlik, damga, birleştirme. Tarayıcıya bağlı değildir, testler aynı kodu çalıştırır.
   Her uygulamanın kaydı aynı kalıptadır: { id, uygulama, olusturma, silindi, surumler: [], fotograflar: [], …kendi alanları }
   Oluşturulduktan sonra alanlar yalnız alanYaz ile değişir: kayit.an = { alan: değiştiği an } birleştirmenin ölçüsüdür.
   Silme bir işarettir (silindi: true): başka cihazın eski kopyası kaydı geri getiremez. */

let saatFarki = 0;
/** Cihazın saati yanlışsa damgalar sunucunun saatine göre yazılır, yoksa hep o cihaz kazanır ya da kaybeder */
export function saatAyarla(sunucu) {
  const fark = sunucu - Date.now();
  saatFarki = Math.abs(fark) > 30000 ? fark : 0;
}
export const simdi = () => new Date(Date.now() + saatFarki).toISOString();

function kisaKimlik(uzunluk) {
  const harfler = 'abcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(uzunluk))].map((b) => harfler[b % harfler.length]).join('');
}
export const kayitKimligi = (an) => `${an.slice(0, 19).replace(/\D/g, '')}-${kisaKimlik(6)}`;

const HARF = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' };

/** Arama ve dosya adı için: küçük harf, Türkçe harfler sade */
export function sade(metin) {
  return String(metin || '').toLocaleLowerCase('tr').replace(/[ığüşöçâîû]/g, (h) => HARF[h]).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Depoda dosya adı da budur: okunur olsun diye verilen yazıdan türer, kayıt sonradan değişse de aynı kalır */
export const dosyaKimligi = (yazi) => [sade(yazi).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60), kisaKimlik(4)].filter(Boolean).join('-');

/** Değişen alanları yazar ve damgalar; aynı kalan alan damgalanmaz */
export function alanYaz(kayit, alanlar) {
  for (const [ad, deger] of Object.entries(alanlar)) {
    if ((kayit[ad] ?? null) === (deger ?? null)) continue;
    const onceki = (kayit.an && kayit.an[ad]) || '';
    let an = simdi();
    if (an <= onceki) an = new Date(Date.parse(onceki) + 1).toISOString(); // saat geri kaysa da son yazılan kalır
    kayit[ad] = deger ?? null;
    kayit.an = { ...kayit.an, [ad]: an };
  }
  return kayit;
}

/* ── Birleştirme: kapi/Kod.gs ile aynı kural (test/kapi.test.js ikisini karşılaştırır) ── */

const kayitListesi = (v) => Array.isArray(v) && v.every((k) => k && typeof k === 'object' && typeof k.id === 'string');

function listeBirlestir(bizdeki, depodaki) {
  const b = new Map(bizdeki.map((k) => [k.id, k]));
  const d = new Map(depodaki.map((k) => [k.id, k]));
  return [...new Set([...d.keys(), ...b.keys()])].map((id) => birlestir(b.get(id) || {}, d.get(id) || {}));
}

/** Alan alan yeni olan kalır, eşitlikte depodaki kalır. Hiçbir karar ya da fotoğraf düşmez: dolu bir kayıt listesinin
    karşısına gelen başka değer yok sayılır */
export function birlestir(bizdeki, depodaki) {
  const b = { __proto__: null, ...bizdeki.an };
  const d = { __proto__: null, ...depodaki.an };
  const sonuc = {};
  const an = {};
  for (const k of new Set([...Object.keys(bizdeki), ...Object.keys(depodaki)])) {
    if (k === 'an' || !/^[A-Za-z][A-Za-z0-9]{0,30}$/.test(k)) continue;
    const bl = Object.hasOwn(bizdeki, k) && kayitListesi(bizdeki[k]);
    const dl = Object.hasOwn(depodaki, k) && kayitListesi(depodaki[k]);
    const bv = Object.hasOwn(bizdeki, k) && (bl || !dl || !depodaki[k].length);
    const dv = Object.hasOwn(depodaki, k) && (dl || !bl || !bizdeki[k].length);
    const yeni = !dv || (bv && (b[k] || '') > (d[k] || ''));
    const z = yeni ? b[k] : d[k];
    if (z) an[k] = z;
    if ((bl || !bv) && (dl || !dv)) sonuc[k] = listeBirlestir(bv ? bizdeki[k] : [], dv ? depodaki[k] : []);
    else sonuc[k] = yeni ? bizdeki[k] : depodaki[k];
  }
  if (Object.keys(an).length) sonuc.an = an;
  return sonuc;
}

function sirala(v) {
  if (Array.isArray(v)) {
    const l = v.map(sirala);
    return kayitListesi(v) ? l.sort((a, b) => (a.id < b.id ? -1 : 1)) : l;
  }
  if (!v || typeof v !== 'object') return v;
  const anahtarlar = Object.keys(v).sort((a, b) => Array.isArray(v[a]) - Array.isArray(v[b]) || (a < b ? -1 : 1));
  return Object.fromEntries(anahtarlar.map((k) => [k, sirala(v[k])]));
}
/** Depodaki dosyanın metni: aynı içerik hep aynı metni verir */
export const metneCevir = (proje) => `${JSON.stringify(sirala(proje), null, 2)}\n`;

/** Yöneticinin yapıştırdığı liste: satır, virgül ya da noktalı virgülle ayrılır, adresin yanında ad olabilir.
    "Ali Yılmaz ali@example.com" → { ad: 'Ali Yılmaz', eposta }. Ad yoksa adresten türetilir: ali.yilmaz@… → Ali Yilmaz.
    Adres bulunamayan parça { ad, eposta: '' } olarak döner */
export function kisiListesi(metin) {
  return String(metin || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean).map((parca) => {
    const eposta = (parca.match(/[^\s<>()"']+@[^\s<>()"']+/) || [''])[0];
    const ad = parca.replace(eposta, '').replace(/[<>()"']/g, '').replace(/\s+/g, ' ').trim();
    const turetilen = eposta.split('@')[0].split('+')[0].split(/[._-]+/).filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1)).join(' ');
    return { ad: ad || turetilen, eposta: eposta.toLowerCase() };
  });
}
