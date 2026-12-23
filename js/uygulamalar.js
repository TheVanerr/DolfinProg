/* Soldaki çubukta duran uygulamalar. Yeni uygulama buraya bir satır ve kendi dosyasıyla eklenir.
   kimlik: kaydın "uygulama" alanı ve adresi (#/kimlik) · baslik: kaydın adı, Drive'daki klasörü de ondan gelir ·
   yukle: sayfaları veren dosya { listeSayfasi(kok), kayitSayfasi(kok, id, altId) }
   hesap: true → kayıt tutmaz; dosyası { hesapSayfasiAc(kok) } verir, sayfa açılınca hesap hazırdır.
   Başka adresteki bir uygulama için yukle yerine adres yazılır, yeni sekmede açılır. */
export const UYGULAMALAR = [
  { kimlik: 'yikama', ad: 'Yıkama Testi', simge: 'damla', aciklama: 'Makine yıkama testleri, sürümleri, sonuçları ve fotoğrafları', baslik: (k) => `${k.firma} ${k.model}`, yukle: () => import('./yikama.js') },
  { kimlik: 'pompa', ad: 'Pompa Hesabı', simge: 'pompa', hesap: true, aciklama: 'Pompa, boru ve dirseklere göre nozzle’daki basınç; Lowara ve Goulds eğrileriyle', yukle: () => import('./pompa.js') },
  { kimlik: 'hava', ad: 'Hava Bıçağı', simge: 'hava', hesap: true, aciklama: 'Blower, boru ve ağız ölçüsünden çıkan havanın hızı', yukle: () => import('./havabicagi.js') },
  { kimlik: 'kapak', ad: 'Kapak Pnömatik', simge: 'kapak', hesap: true, aciklama: 'Kapak ağırlığı ve pistona göre regülatör basıncı ve kompresör debisi', yukle: () => import('./kapak.js') },
  { kimlik: 'isi', ad: 'Isıtma ve Enerji', simge: 'isi', hesap: true, aciklama: 'Tanka göre rezistans gücü, ısınma süresi ve günlük elektrik tüketimi', yukle: () => import('./isi.js') }
];

export const uygulama = (kimlik) => UYGULAMALAR.find((u) => u.kimlik === kimlik);
/** Kaydın Drive'daki klasörü: "Yıkama Testi - FİRMA MODEL" */
export function klasorAdi(kayit) {
  const u = uygulama(kayit.uygulama);
  return u && u.baslik ? `${u.ad} - ${u.baslik(kayit)}` : kayit.id;
}
