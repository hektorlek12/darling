# Darling — Güncellenmiş Kurulum ve Sorun Giderme Rehberi

## 1. GitHub'a Yükleme ve APK Derleme
1. Bu zip içindeki **tüm dosya ve klasörleri** (`.github/workflows/build-apk.yml` dahil) GitHub'daki `darling` deponun ana dizinine yükleyip eskisinin üzerine yaz.
2. **Actions** sekmesinden **Build Darling APK** çalışmasını bekle (yeşil tik ✓).
3. En alttaki **Artifacts → darling-apk** dosyasını indirip kur.

## 2. Google ile Giriş `[10]` Hatasını Kalıcı Çözme (Zorunlu Firebase Ayarı)
Kod tarafındaki çakışan `androidClientId` kaldırıldı. Ancak `firebase/google-services.json` dosyan şu an şu iki soruna sahip:
- `oauth_client` listesi **boş** (`[]`) — yani Firebase'e APK'nın SHA-1 parmak izi eklenmemiş.
- `google-services.json` proje numarası **`582371015414`** (`darling-f33f1`), fakat kod içindeki `GOOGLE_WEB_CLIENT_ID` ise **`165895168608`** projesine ait.

Kalıcı çözüm için:
1. GitHub Actions → **Build Darling APK** → **Print APK SHA-1 and SHA-256 Fingerprints** adımındaki `SHA1:` değerini kopyala.
2. [Firebase Console](https://console.firebase.google.com/) → **darling-f33f1** → **Proje Ayarları** → **Uygulamalarınız** (`com.darling.app`) → **Parmak izi ekle** deyip `SHA1` değerini yapıştır.
3. Aynı ekrandan güncel **`google-services.json`** dosyasını indirip `firebase/google-services.json` üzerine yaz.
4. Firebase → **Authentication → Sign-in method → Google** bölümündeki **Web client ID** değerini `capacitor.config.json`, `.github/workflows/build-apk.yml` (`server_client_id`) ve `www/index.html` (`GOOGLE_WEB_CLIENT_ID`) içine aynı olacak şekilde koy.
5. **Önemli (SHA-1 her build'de değişmesin diye):** GitHub Actions her çalışmada yeni rastgele `debug.keystore` üretir. Sabit tutmak için bilgisayarında `~/.android/debug.keystore` dosyasını base64'e çevirip GitHub depo ayarlarından **Settings → Secrets and variables → Actions → New repository secret** adıyla `ANDROID_DEBUG_KEYSTORE_BASE64` olarak ekle. Workflow bunu otomatik kullanacak.

## 3. Konum İzni ve Arka Plan Konumu
- `ACCESS_BACKGROUND_LOCATION` ve `FOREGROUND_SERVICE_LOCATION` izinleri eklendi.
- Android gizlilik kuralları gereği hiçbir uygulama "Her zaman izin ver" ayarını veya cihazın GPS anahtarını kullanıcıdan habersiz zorla açamaz; ancak uygulama artık sırasıyla **GPS → Ağ/Wi-Fi → İnternet (IP) yaklaşık konum** yedekleme zinciriyle çalışır. Kesin ve sürekli konum için telefonundan **Ayarlar → Uygulamalar → Darling → İzinler → Konum → Her zaman izin ver** seçebilirsin.
