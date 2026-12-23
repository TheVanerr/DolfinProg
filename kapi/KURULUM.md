# Kapının kurulumu

Kapı, uygulama ile veriler arasındaki Google Apps Script programıdır. Kuran kişinin Google hesabında çalışır: dosyalar onun Drive'ında **DolfinProg** klasörüne yazılır, giriş kodları onun Gmail'inden gider, ilk yönetici odur.

```
node araclar/kur.js
```

Sıra size gelince **SİZDE** yazar ve gereken sayfayı açar:

1. **Google girişi:** dosyaların duracağı hesabı seçip izin verin.
2. **Apps Script API** kapalıysa açılan sayfada düğmesini açın.
3. **Betiğin izinleri:** açılan düzenleyicide **Çalıştır**'a basıp izin verin. "Google bu uygulamayı doğrulamadı" yazarsa **Gelişmiş → DolfinProg Kapısı'na git**; betik sizindir. Bu adım haftalık aktarımı da kurar.
4. **Uygulama:** aynı Gmail ile girin. Açılan **Kapı ayarları**'ndaki bağlantıyla GitHub anahtarını oluşturup yapıştırın.

Yarıda kalırsa komutu yeniden çalıştırın. `Kod.gs` ya da `js/tablo.js` değişince de aynı komut kapıyı günceller, adres aynı kalır.

## Sorun çıkarsa

Düzenleyicide (script.google.com → DolfinProg Kapısı) **denetle**'yi seçip **Çalıştır**'a basın: eksik izinleri sorar; Drive, GitHub ve haftalık aktarımın durumu ile geçerli bir giriş kodu günlükte yazar.

| Belirti | Yapılacak |
|---|---|
| GitHub anahtarının izni yok ya da süresi dolmuş | Durum düğmesi → **Kapı ayarları** → yeni anahtar. |
| Google izinleri eksik | **denetle**'yi çalıştırıp istenen izinlerin hepsini verin. |
| Drive API hizmeti açık değil | Düzenleyicide **Hizmetler +** → **Drive API** → **Ekle**, sonra `node araclar/kur.js`. |
| Giriş kodu gelmiyor | Spam klasörüne bakın ya da **denetle**'nin günlüğündeki kodla girin. |
| Haftalık aktarım gelmedi | Google hata e-postası gönderir. **Drive aktarımı → Şimdi aktar** hatayı ekranda gösterir. |
