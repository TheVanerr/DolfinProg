/* Uygulamanın hangi kayıtlarla açıldığı. Adreste ?test varsa bütün kayıtlar (veritabanı, oturum, taslak) ayrı adla tutulur:
   test modu gerçek kayıtlara dokunamaz. Test adı "dolfinprog_" ile başlamaz: gerçek uygulamadan çıkış da onu silmez */
export const TEST = new URLSearchParams(location.search).has('test');
export const AD = TEST ? 'dolfinprogtest' : 'dolfinprog';
/** Uygulamanın bu moddaki açılış adresi */
export const ADRES = location.pathname + (TEST ? '?test' : '');
