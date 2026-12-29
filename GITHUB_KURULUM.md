# GitHub kurulumu
1. Zip'i açın; İÇİNDEKİ her şeyi (gizli `.github` klasörü dahil) deponun köküne, `main` dalına yükleyin. Depodaki eski kök `index.html` ve `manifest.json` varsa silin (yoksa yenisinin üzerine yazar).
2. Settings > Pages > Source: **GitHub Actions**.
3. Actions sekmesinde "Build Darling APK" bitince `darling-apk` dosyasını indirin ve iki telefona kurun.
4. Supabase > SQL Editor: `supabase/kurulum.sql` dosyasını çalıştırın.
5. Web adresinizi (https://KULLANICI.github.io/DEPO/) Supabase > Authentication > URL Configuration ve Spotify Redirect URIs listesine ekleyin.
6. Eşleşme: iki taraf da giriş yapar; biri Ayarlar'dan diğerinin e-postasına istek gönderir, diğeri "Onayla"ya basar.
