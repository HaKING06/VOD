# VOD Studio for Kick

[İndirme ve kurulum](https://vod.haking.tr/indir.html) · [Sürüm notları](CHANGELOG.md)

VOD Studio, Kick yayın tekrarları için bağımsız bir WebExtension’dır. Oynatma hızını 0,25×–4× arasında 0,01 adımla ayarlar, boşluk basılıyken 2× uygular ve kaldığınız konumu tarayıcıda saklar.

## Kurulum

[Chrome kurulum kılavuzu](https://vod.haking.tr/chrome-kurulum.html)

- Chrome, Edge, Brave, Opera ve Vivaldi için ilgili ZIP’i çıkarın, tarayıcının eklenti sayfasında geliştirici modunu açın ve paketlenmemiş klasörü yükleyin.
- Firefox için ZIP’i `about:debugging#/runtime/this-firefox` üzerinden geçici eklenti olarak yükleyin. Kalıcı kurulum imzalı bir paket gerektirir.
- Safari için ZIP, macOS’ta desteklenen sürümlerde geçici test veya [Apple paketleyicisi](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari) için kaynaktır. Kalıcı dağıtım Safari uygulama paketi gerektirir.

Eklenti mağazalarına yükleme ayrı bir yayın adımıdır. Mevcut bir paketlenmemiş kurulumda izleme geçmişini taşımak için yeni dosyaları aynı klasöre çıkarıp eklentiyi yeniden yükleyin. Eski sayısal kayıtlar aynı eklenti kimliğiyle okunur.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| Boşluk | Kısa basışta oynat/duraklat, basılı tutunca 2× |
| `[` / `]` | Hızı 0,05 azalt / artır |
| `2` | Hızı 2× yap |
| Ters eğik çizgi | Hızı 1× yap |

## Geliştirme ve yayın

- `extension/` tarayıcı eklentisinin kaynağıdır.
- Depo kökü, mevcut Cloudflare Git dağıtımının statik site girişidir.
- `npm run check` JavaScript sözdizimini kontrol eder.
- `npm run package` (PowerShell 7) tarayıcı ZIP’lerini ve eski indirme URL’si için `VOD.zip` dosyasını üretir.
- Sürüm değiştiğinde manifesti, `package.json`, `version.json`, site sayfalarını, indirme bağlantılarını ve değişiklik günlüğünü güncelleyin. Paketleri yeniden üretin ve eski sürüm dosyalarını kaldırın.
- Sürüm kontrolü eklenti açıldığında `version.json` üzerinden çalışır ve yeni sürüm için siteye bağlantı gösterir.

[MIT lisansı](LICENSE)
