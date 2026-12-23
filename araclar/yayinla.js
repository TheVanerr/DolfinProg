/* Yayınlama:   node araclar/yayinla.js "ne değişti"
   Testleri çalıştırır, sızıntı arar (anahtar, gerçek e-posta), sürümü yazar, commit ve push yapar. GitHub Pages main dalını kendiliğinden yayınlar. */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const kok = path.resolve(import.meta.dirname, '..');
const calis = (komut, ...a) => {
  const y = spawnSync(komut, a, { cwd: kok, encoding: 'utf8' });
  if (y.status) { console.error(`${komut} ${a[0]} başarısız:\n${y.stdout}${y.stderr}`); process.exit(1); }
  return y.stdout.trim();
};
const ileti = process.argv[2];
if (!ileti) { console.error('Ne değiştiğini yazın: node araclar/yayinla.js "ne değişti"'); process.exit(1); }

calis(process.execPath, '--test');
calis('git', 'add', '-A');
for (const d of calis('git', 'ls-files', '-z').split('\0').filter((x) => /\.(js|gs|html|css|json|md|webmanifest)$/.test(x))) {
  const metin = readFileSync(path.join(kok, d), 'utf8');
  const sizinti = metin.match(/github_pat_[A-Za-z0-9_]{30,}|gh[pous]_[A-Za-z0-9]{30,}/) || [...metin.matchAll(/[\w.+-]+@(gmail|hotmail|outlook|yahoo|icloud)\.com/gi)].find(([e]) => !/^n?(ornek|ad|deneme)/i.test(e));
  if (sizinti) { console.error(`Yayınlanmadı: ${d} içinde anahtar ya da gerçek e-posta var.`); process.exit(1); }
}
const surum = new Date().toISOString().slice(0, 19).replace('T', ' ');
writeFileSync(path.join(kok, 'js/surum.js'), `/* Yayındaki sürüm. araclar/yayinla.js yazar, elle değiştirilmez */\nexport const SURUM = '${surum}';\n`);
calis('git', 'add', '-A');
calis('git', 'commit', '-m', ileti);
calis('git', 'push', 'origin', 'main');
console.log(`Yayınlandı (${surum}). Bir iki dakika içinde: https://thevanerr.github.io/DolfinProg/`);
