/* Uygulama olarak yükleme */

import { h, simge } from './arac.js';
import { bildir } from './baglam.js';
import { pencere } from './pencere.js';

const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const kuruluMu = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

let istek = null; // Chrome ve Edge'in yükleme penceresi; hazır olunca gelir
const dinleyen = new Set();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); istek = e; dinleyen.forEach((fn) => fn()); });
addEventListener('appinstalled', () => { istek = null; bildir('DolfinProg yüklendi, artık ana ekrandan açabilirsiniz.', { sure: 8000 }); dinleyen.forEach((fn) => fn()); });
export const yuklemeDinle = (fn) => dinleyen.add(fn);

const adim = (...yazi) => h('li', {}, ...yazi);
export async function yukle() {
  if (istek) {
    const i = istek;
    istek = null;
    await i.prompt();
    return;
  }
  const d = pencere(h('div', { class: 'pencere' }, h('h2', {}, 'Ana ekrana yükleyin'),
    IOS ? h('ol', {}, adim('Bu sayfayı ', h('strong', {}, 'Safari'), ' ile açın.'), adim('Alttaki (iPad\'de üstteki) ', h('strong', {}, 'Paylaş'), ' simgesine dokunun ', simge('paylas')), adim(h('strong', {}, 'Ana Ekrana Ekle'), '\'yi seçip ', h('strong', {}, 'Ekle'), ' deyin.'))
      : h('ol', {}, adim('Bu sayfayı ', h('strong', {}, 'Chrome'), ' ya da ', h('strong', {}, 'Edge'), ' ile açın.'), adim('Tarayıcının sağ üstündeki menüyü (⋮ ya da …) açın.'), adim(h('strong', {}, 'Uygulamayı yükle'), ' ya da ', h('strong', {}, 'Ana ekrana ekle'), ' deyin.')),
    h('div', { class: 'pencere-alt' }, h('button', { type: 'button', class: 'btn ana', onclick: () => d.close() }, 'Tamam'))));
}

