/* Soldaki çubukta duran uygulamalar. Yeni uygulama buraya bir satır ve kendi dosyasıyla eklenir.
   kimlik: kaydın "uygulama" alanı ve adresi (#/kimlik) · baslik: kaydın adı, Drive'daki klasörü de ondan gelir ·
   yukle: sayfaları veren dosya { listeSayfasi(kok), kayitSayfasi(kok, id, altId) }
   Başka adresteki bir uygulama için yukle yerine adres yazılır, yeni sekmede açılır. */
export const UYGULAMALAR = [
  { kimlik: 'yikama', ad: 'Yıkama Testi', simge: 'damla', aciklama: 'Makine yıkama testleri, sürümleri, sonuçları ve fotoğrafları', baslik: (k) => `${k.firma} ${k.model}`, yukle: () => import('./yikama.js') },
  { kimlik: 'pompa', ad: 'Pompa Hesabı', simge: 'pompa', aciklama: 'Pompa, boru ve dirseklere göre nozzle’daki basınç; Lowara ve Goulds eğrileriyle', baslik: (k) => `${k.firma} ${k.model}`, yukle: () => import('./pompa.js') },
  { kimlik: 'hava', ad: 'Hava Bıçağı', simge: 'hava', aciklama: 'Blower, boru ve ağız ölçüsünden çıkan havanın hızı', baslik: (k) => `${k.firma} ${k.model}`, yukle: () => import('./havabicagi.js') }
];

export const uygulama = (kimlik) => UYGULAMALAR.find((u) => u.kimlik === kimlik);
/** Kaydın Drive'daki klasörü: "Yıkama Testi - FİRMA MODEL" */
export function klasorAdi(kayit) {
  const u = uygulama(kayit.uygulama);
  return u ? `${u.ad} - ${u.baslik(kayit)}` : kayit.id;
}
