/* Pencereler: sorular, hesap, kişiler, kapı ayarları, Drive aktarımı */

import { avatar, h, kisaGun, simge, tarihSaat } from './arac.js';
import { kisiListesi } from './cekirdek.js';
import { benimAdim, bildir, cagir, cihaziBosalt, depo, guvenli, kapili, kisiAdi, oturum, oturumYaz, yonetici } from './baglam.js';
import { girisFormu } from './giris.js';
import { sorunRaporu } from './gunluk.js';
import { TEST } from './ortam.js';
import { SURUM } from './surum.js';
import { kuruluMu, yukle } from './yukle.js';

export function pencere(icerik) {
  let yazildi = false;
  const d = h('dialog', {
    onclose: () => d.remove(),
    onclick: (e) => { if (e.target === d && !yazildi) d.close(); },
    oninput: () => { yazildi = true; }
  }, icerik);
  document.getElementById('pencereler').append(d);
  d.showModal();
  return d;
}
const dugme = (yazi, onclick, sinif = '') => h('button', { type: 'button', class: `btn ${sinif}`, onclick }, yazi);
const hataSatiri = () => h('p', { class: 'hata-metni', role: 'alert' });

/* ── Silme soruları ── */

/** @returns söz: onaylandı mı */
const sor = (kur) => new Promise((tamam) => {
  let evet = false;
  const d = pencere(kur({ evet: () => { evet = true; d.close(); }, vazgec: () => d.close() }));
  d.addEventListener('close', () => tamam(evet));
});
/** Kolay silinen şeyler için tek soru */
export const eminMisiniz = ({ baslik, metin, sil = 'Sil', im = 'sil' }) => sor(({ evet, vazgec }) => h('div', { class: 'pencere' }, h('h2', {}, baslik), metin && h('p', {}, metin),
  h('div', { class: 'pencere-alt' }, dugme('Vazgeç', vazgec), dugme([simge(im), sil], evet, 'ana'))));

/* ── Hesap ── */

export function girisPenceresi() {
  const d = pencere(girisFormu({
    ileti: 'Bu cihazın oturumu kapanmış. Giriş yapınca bekleyen kayıtlar gönderilir.',
    tamam: () => location.reload(), // giren başkası olabilir: ekran onun yetkisine göre açılsın
    vazgec: () => d.close()
  }));
}

const YETKI = { okur: 'Yalnız görür', yazar: 'Yazar', yonetici: 'Yönetici' };

/** Geliştirme için: sürüm, test modu, sorun bildirme */
const gelistirme = () => h('div', { class: 'gelistirme' }, h('span', {}, `Sürüm ${SURUM}`),
  dugme('Sorun bildir', guvenli(async () => {
    await navigator.clipboard.writeText(sorunRaporu({ durum: depo.durum(), yetki: (oturum.ben || {}).y }));
    bildir('Rapor kopyalandı. Yapıştırıp “Ne oldu” satırını doldurun.', { sure: 8000 });
  }), 'sade'),
  !TEST && h('a', { class: 'btn sade', href: '?test' }, 'Test modu'));

export function hesapPenceresi() {
  const s = depo.durum();
  if (!kapili) {
    const d = pencere(h('div', { class: 'pencere' }, h('h2', {}, 'Kayıtlar bu cihazda'),
      h('p', {}, TEST ? 'Test modundasınız: yazdıklarınız gerçek kayıtlara geçmez, internete gönderilmez.' : 'Kapı henüz kurulmadı: kayıtlar ve fotoğraflar yalnız bu tarayıcıda duruyor. Kurulup giriş yapılınca hepsi kendiliğinden gönderilir.'), gelistirme(),
      h('div', { class: 'pencere-alt' }, dugme('Kapat', () => d.close()))));
    return;
  }
  if (s.durum === 'giris') { girisPenceresi(); return; }
  const cik = guvenli(async () => {
    const uyari = s.bekleyen ? `${s.bekleyen} kayıt henüz gönderilmedi ve KAYBOLACAK. ` : '';
    if (confirm(`${uyari}Çıkış yapılsın mı? Bu cihazdaki kopya silinir, gönderilmiş kayıtlar durur.`)) await cihaziBosalt();
  });
  const { ben } = oturum;
  const d = pencere(h('div', { class: 'pencere' },
    h('div', { class: 'ben' }, avatar(benimAdim()), h('div', {}, h('h2', {}, benimAdim()), h('p', {}, `${ben.e} · ${YETKI[ben.y]}`))),
    h('p', {}, s.son ? `Son eşitleme: ${tarihSaat(s.son)}.` : 'Henüz eşitlenmedi.', s.bekleyen ? ` Gönderilmeyi bekleyen: ${s.bekleyen}.` : ''),
    s.mesaj && h('p', { class: 'hata-metni' }, s.mesaj),
    h('div', { class: 'ayar-dugme' },
      yonetici() && dugme([simge('kisi'), 'Kişiler'], () => { d.close(); kisilerPenceresi(); }),
      !kuruluMu() && dugme([simge('telefon'), 'Uygulamayı yükle'], () => { d.close(); yukle(); }),
      yonetici() && dugme([simge('bulut'), 'Drive aktarımı'], () => { d.close(); aktarimPenceresi(); }),
      yonetici() && dugme([simge('karar'), 'Kapı ayarları'], () => { d.close(); kapiPenceresi(); })),
    gelistirme(),
    h('div', { class: 'pencere-alt' },
      dugme('Çıkış yap', cik, 'sade tehlike solda'),
      dugme('Kapat', () => d.close()),
      dugme('Şimdi eşitle', guvenli(async () => { d.close(); await depo.hatalariSifirla(); await depo.esitle(); }), 'ana'))));
}

/* ── Kişiler (yönetici) ── */

export function kisilerPenceresi() {
  const liste = h('div', { class: 'kisiler' }, h('p', {}, 'Kişiler alınıyor…'));
  const hata = hataSatiri();
  let duzenlenen = null;
  const ad = h('input', { class: 'girdi', maxLength: 60, autocomplete: 'off' });
  const adAlani = h('label', { class: 'alan' }, h('span', {}, 'Ad'), ad);
  const adresler = h('textarea', { class: 'girdi', rows: 3, autocomplete: 'off', spellcheck: false, placeholder: 'Ad Soyad adres@gmail.com\nadres2@gmail.com' });
  const adresAlani = h('label', { class: 'alan' }, h('span', {}, 'Gmail adresleri: her satıra bir kişi, adını da yazabilirsiniz'), adresler);
  const yetki = h('select', { class: 'girdi' }, Object.entries(YETKI).map(([v, y]) => h('option', { value: v }, y)));
  const baslik = h('h3');
  const kaydetBtn = h('button', { class: 'btn ana' });
  yetki.value = 'yazar';

  const doldur = (k) => {
    duzenlenen = k;
    adAlani.hidden = !k;
    adresAlani.hidden = !!k;
    ad.value = k ? k.a : '';
    yetki.value = k ? k.y : 'yazar';
    yetki.disabled = !!(k && k.sahip);
    baslik.textContent = k ? `Düzenle: ${k.e}` : 'Kişi ekle';
    kaydetBtn.textContent = k ? 'Kaydet' : 'Ekle';
    hata.textContent = '';
    if (k) ad.focus();
  };
  let kayitli = [];
  const ciz = ({ kisiler }) => {
    kayitli = kisiler.filter((k) => !k.p).map((k) => k.e);
    oturumYaz({ kisiler: kisiler.map(({ e, a, p }) => ({ e, a, p })) });
    oturumYaz({ ben: { ...oturum.ben, a: kisiAdi(oturum.ben.e) } });
    liste.replaceChildren(...kisiler.filter((k) => !k.p).map((k) => h('div', { class: 'kisi' }, avatar(k.a),
      h('div', {}, h('strong', {}, k.a), h('span', {}, `${k.e} · ${YETKI[k.y]}${k.sahip ? ' (kuran)' : ''}`)),
      h('button', { type: 'button', class: 'simge-btn', title: 'Düzenle', 'aria-label': `Düzenle: ${k.a}`, onclick: () => doldur(k) }, simge('kalem')),
      !k.sahip && h('button', { type: 'button', class: 'simge-btn', title: 'Çıkar', 'aria-label': `Çıkar: ${k.a}`, onclick: () => cikar(k) }, simge('sil')))));
  };
  const iste = async (islem, alanlar) => {
    hata.textContent = '';
    kaydetBtn.disabled = true;
    try { ciz(await cagir(islem, alanlar)); return true; } catch (e) { hata.textContent = e.message; return false; } finally { kaydetBtn.disabled = false; }
  };
  const cikar = async (k) => {
    if (confirm(`${k.a} (${k.e}) çıkarılsın mı? Artık giremez. Cihazındaki kayıtlar, gönderilmemiş olanlarla birlikte ilk açılışta silinir; gönderdikleri durur.`)) await iste('kisiSil', { eposta: k.e });
  };
  const form = h('form', { class: 'kisi-form', onsubmit: async (e) => {
    e.preventDefault();
    if (kaydetBtn.disabled) return;
    if (duzenlenen) {
      if (await iste('kisiYaz', { eposta: duzenlenen.e, ad: ad.value, yetki: yetki.value })) doldur(null);
      return;
    }
    const secilen = yetki.value;
    const kalan = kisiListesi(adresler.value);
    if (!kalan.length) { hata.textContent = 'En az bir Gmail adresi yazın.'; return; }
    let eklenen = 0;
    // Sırayla eklenir; bir adres sorunluysa o ve sonrakiler kutuda kalır, düzeltilip yeniden denenir
    while (kalan.length) {
      const [k] = kalan;
      if (!k.eposta) { hata.textContent = `“${k.ad}” bir adres değil.`; break; }
      if (!kayitli.includes(k.eposta)) { // listede olanın adı ve yetkisi ezilmesin
        if (!await iste('kisiYaz', { eposta: k.eposta, ad: k.ad, yetki: secilen })) { hata.textContent = `${k.eposta}: ${hata.textContent}`; break; }
        eklenen += 1;
      }
      kalan.shift();
    }
    adresler.value = kalan.map((k) => `${k.ad} ${k.eposta}`.trim()).join('\n');
    if (eklenen) bildir(eklenen === 1 ? 'Kişi eklendi, artık girebilir.' : `${eklenen} kişi eklendi, artık girebilirler.`);
  } }, baslik, adAlani, adresAlani,
  h('label', { class: 'alan' }, h('span', {}, 'Yetki'), yetki),
  hata, h('div', { class: 'pencere-alt' }, dugme('Kapat', () => d.close()), kaydetBtn));
  form.noValidate = true;
  doldur(null);
  const d = pencere(h('div', { class: 'pencere' }, h('h2', {}, 'Kişiler'),
    h('p', {}, 'Yalnız buradaki adresler girebilir. “Yazar” kayıt ve fotoğraf ekler, düzeltir. Eklediğiniz kişi uygulamayı açıp Gmail adresini yazar, gelen kodla girer.'), liste, form));
  iste('kisiler');
}

/* ── Kapı ayarları (yönetici) ── */

export const KURULUM = 'https://github.com/TheVanerr/DolfinProg/blob/main/kapi/KURULUM.md';
export const anahtarBitisi = () => String(oturum.githubBitis || '').slice(0, 10);

export function kapiPenceresi() {
  const durumYazi = h('p', {}, 'Denetleniyor…');
  const driveYazi = h('p', {});
  const hata = hataSatiri();
  const girdi = h('input', { class: 'girdi', type: 'password', autocomplete: 'off', placeholder: 'github_pat_…', 'aria-label': 'GitHub anahtarı' });
  const kaydetBtn = h('button', { class: 'btn ana' }, 'Anahtarı kaydet');
  const sayfa = 'https://github.com/settings/personal-access-tokens/new?name=DolfinProg&target_name=TheVanerr&expires_in=365&contents=write';
  const gb = (bayt) => `${(Math.max(0, bayt) / 2 ** 30).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} GB`;
  const ciz = (y) => {
    oturumYaz({ githubBitis: y.githubBitis, drive: y.drive || '' });
    const bitis = anahtarBitisi();
    durumYazi.textContent = y.github ? `GitHub anahtarı kayıtlı${bitis ? `, ${kisaGun(bitis)} tarihine kadar geçerli` : ''}.` : 'GitHub anahtarı girilmedi: kayıtlar depoya gönderilemiyor.';
    driveYazi.replaceChildren(...(y.drive ? [y.drive, ' ', h('a', { href: `${KURULUM}#sorun-çıkarsa`, target: '_blank', rel: 'noopener' }, 'Kurulum notu')]
      : [y.driveToplam ? `Google Drive: ${gb(y.driveToplam - y.driveDolu)} boş yer var (toplam ${gb(y.driveToplam)}).` : '']));
    driveYazi.className = y.drive ? 'hata-metni' : '';
  };
  const yenile = async () => ciz(await cagir('kapiDurumu'));
  const d = pencere(h('form', { class: 'pencere', onsubmit: async (e) => {
    e.preventDefault();
    kaydetBtn.disabled = true;
    hata.textContent = '';
    try {
      await cagir('anahtarYaz', { anahtar: girdi.value.trim() });
      girdi.value = '';
      bildir('GitHub anahtarı kaydedildi');
      await yenile();
      depo.esitle();
    } catch (x) { hata.textContent = x.message; } finally { kaydetBtn.disabled = false; }
  } }, h('h2', {}, 'Kapı ayarları'), durumYazi, driveYazi,
  h('p', {}, 'Yeni anahtar için:'),
  h('ol', {},
    h('li', {}, h('a', { href: sayfa, target: '_blank', rel: 'noopener' }, 'GitHub anahtar sayfasını açın'), ': ad, süre ve izin dolu gelir.'),
    h('li', {}, h('code', {}, 'Repository access'), ': ', h('code', {}, 'Only select repositories'), ' → ', h('code', {}, 'DolfinProg-veri'), '.'),
    h('li', {}, h('code', {}, 'Permissions'), ' altında ', h('code', {}, 'Contents: Read and write'), ' yazmalı. ', h('code', {}, 'Generate token'), ' ile bitirin.'),
    h('li', {}, 'Çıkan anahtarı buraya yapıştırın. Yalnız kapıda saklanır, hiçbir cihaza inmez.')),
  girdi, hata,
  h('div', { class: 'pencere-alt' }, dugme('Kapat', () => d.close()), kaydetBtn)));
  yenile().catch((e) => { durumYazi.textContent = e.message; });
}

/** Yöneticinin bilmesi gereken sorun; yoksa null */
export function kapiUyarisi(s) {
  const ac = { dugme: 'Kapı ayarları', tikla: kapiPenceresi };
  if (['GITHUB', 'IZIN', 'DRIVE'].includes(s.kod)) {
    return yonetici() ? { yazi: s.mesaj, ...ac } : { yazi: `${s.kod === 'DRIVE' ? 'Fotoğraflar' : 'Kayıtlar'} gönderilemiyor, yöneticiye haber verin. O zamana kadar bu cihazda bekler.` };
  }
  if (!yonetici()) return null;
  if (oturum.drive) return { yazi: oturum.drive, ...ac };
  const bitis = anahtarBitisi();
  if (bitis && Date.parse(bitis) - Date.now() < 21 * 864e5) return { yazi: `GitHub anahtarının süresi ${kisaGun(bitis)} günü doluyor, yenileyin.`, ...ac };
  return null;
}

/* ── Haftalık Drive aktarımı (yönetici) ── */

export function aktarimPenceresi() {
  const durumYazi = h('p', {}, 'Bakılıyor…');
  const hata = hataSatiri();
  const ciz = (a) => {
    oturumYaz({ aktarim: a });
    durumYazi.replaceChildren(...(a ? [`Son aktarım: ${tarihSaat(a.an)}, ${a.kayit} kayıt. `, h('a', { href: `https://drive.google.com/file/d/${a.dosya}/view`, target: '_blank', rel: 'noopener' }, 'Excel dosyasını aç'),
      a.okunamayan ? ` · ${a.okunamayan} kayıt okunamadı, aktarılmadı.` : ''] : ['Henüz aktarım yapılmadı.']));
  };
  const simdiBtn = dugme([simge('bulut'), 'Şimdi aktar'], async () => {
    simdiBtn.disabled = true;
    hata.textContent = '';
    durumYazi.textContent = 'Aktarılıyor…';
    try { await depo.esitle(); ciz((await cagir('aktar', {}, 180000)).aktarim); bildir('Drive\'a aktarıldı'); } catch (e) { ciz(oturum.aktarim); hata.textContent = e.message; } finally { simdiBtn.disabled = false; }
  }, 'ana');
  const d = pencere(h('div', { class: 'pencere' }, h('h2', {}, 'Google Drive aktarımı'),
    h('p', {}, 'Her cuma 17:00 ile 18:00 arasında bütün kayıtlar Drive\'daki ', h('strong', {}, 'DolfinProg / Haftalık Aktarım'), ' klasörüne Excel ve yedek dosyası olarak yazılır. Fotoğraflar eklendikleri anda Drive\'a gider.'),
    durumYazi, hata, h('div', { class: 'pencere-alt' }, dugme('Kapat', () => d.close()), simdiBtn)));
  cagir('kapiDurumu').then((y) => ciz(y.aktarim)).catch((e) => { durumYazi.textContent = ''; hata.textContent = e.message; });
}
