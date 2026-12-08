# GNO Planlayıcı

Ulusal kredi veya AKTS ile dönem ortalamasını (YNO) ve ağırlıklı genel not ortalamasını (AGNO) hesaplayan, tarayıcıda çalışan bir öğrenci aracı. Not hedefi, ders tekrarı, YÖK not dönüşümü ve geçiş koşulları için ön kontrol sunar.

**[GNO Planlayıcı’yı aç](https://oguzhankaygin.github.io/gno-planlayici/)**

## Kullanım

1. **Derslerim.** Ulusal kredi veya AKTS seç. Dersleri dönemleriyle ekle ve tekrar edilen dersleri işaretle. Tekrarları aynı kodla, kod yoksa aynı adla eşleştir. Üniversitenin harf notu skalasını, tekrar kuralını ve iki ondalık işlemini ayarla. YNO her dönemin kendi notlarını kullanır. AGNO, tekrar zincirinden seçilen notu kullanır.
2. **Hedef/Senaryo.** Hedef AGNO ve gelecekte alacağın yeni derslerin toplam kredisini gir. Hesap, seçili yuvarlama veya kesme kuralıyla hedefin görünmesi için gereken asgari kredi ağırlıklı ortalamayı verir. Ders tekrarları için bir veya daha fazla bağımsız senaryo oluştur ve mevcut AGNO ile farkına bak.
3. **100’lük karşılık.** 4’lük notu gir veya hesaplanan AGNO’yu kullan. 1,00–4,00 aralığındaki iki ondalıklı değerler YÖK tablosundan okunur. Örneğin 3,00 → 76,66 ve 90 eşiği → 3,58.
4. **Geçiş ön kontrolü.** Mevcut ve hedef programın bilgilerini gir. Beş başvuru yolunun sonucunu, gerekçelerini ve yönetmelik maddelerini incele. Merkezi yerleştirme ve kurum içi geçiş farklı taban puanı alanları kullanır.
5. **Transkript.** `ad;kredi;not;dönem` başlıklı CSV yükle veya transkript metnini çevrimdışı ayrıştır. CSV dışa aktarımı kod ve tekrar bilgisini de saklar. Metin ayrıştırıcı `MAT101 Matematik I 3 5 BB` gibi satırları tanır. Birden çok sayısal sütun varsa öneriyi transkriptinle karşılaştır. İstersen **Claude’da aç** ile kopyalanan istemi Claude’a yapıştır, dönen JSON’u doğrula ve önizlemeyi incele. Dersler ancak **Derslerime ekle** seçildiğinde aktarılır.
6. **Özet.** Markdown olarak kopyala veya yazdır. Geçiş sonuçları madde numaralarını ve kaynak bağlantısını içerir.

## Kaynaklar

- [YÖK 4’lükten 100’lüğe not dönüşüm tablosu](https://atauni.edu.tr/ogrenci-isleri-daire-baskanligi/wp-content/uploads/sites/18/2025/10/YOK_Cevirim-Tablosu_4-LUKTEN-100-LUGE.pdf), Atatürk Üniversitesi Öğrenci İşleri Daire Başkanlığı, Ekim 2025.
- [Yükseköğretim Kurumlarında Önlisans ve Lisans Düzeyindeki Programlar Arasında Geçiş, Çift Anadal, Yan Dal ile Kurumlar Arası Kredi Transferi Yapılması Esaslarına İlişkin Yönetmelik](https://www.mevzuat.gov.tr/MevzuatMetin/yonetmelik/7.5.13948.pdf), RG 24/04/2010, 27561. Son değişiklik RG 28/02/2026, 33182.

## Sınırlamalar

Üniversitelerin kredi türü, harf skalası, ders tekrarı, yuvarlama ve dönüşüm uygulamaları değişebilir. Hesap, verdiğin ders ve ayarları kullanır. YÖK tablosu 1,00 altındaki iki ondalıklı notları kapsamaz. Çevrimdışı transkript ayrıştırıcı her üniversitenin sütun düzenini tanımaz. Claude doğrulaması dersin metindeki adını/kodunu, aynı satırdaki krediyi ve seçili skaladaki harf notunu kontrol eder. Dönemi, tekrar işaretini ve doğru kredi sütununun seçildiğini önizlemede doğrula.

Bu araç resmî karar vermez. Senato ek kriter koyabilir. Program eşdeğerliğini, başvuru tarihlerini, kontenjanları ve diğer şartları ilgili üniversite ve YÖK ilanlarından kontrol et.

## Gizlilik

Hesap ve çevrimdışı içe aktarma cihazında yapılır. **Bu tarayıcıda sakla** seçeneği dersleri, ayarları ve planları yerel depolamaya kaydeder. Ham transkript ve Claude yanıtı kayda alınmaz. **Verilerimi sil** yerel kaydı ve açık oturumdaki verileri temizler. Claude seçeneği bir sekme açar ve istemi panoya kopyalar. Metni Claude’a göndermek için bu sekmeye kendin yapıştırıp göndermen gerekir. Bu işlemden önce kişisel bilgilerini metinden çıkarabilirsin.

## Yerel çalıştırma ve test

Bağımlılık kurulumu gerekmez. Proje kökünde şu komutu çalıştırıp tarayıcıda `http://localhost:8000` adresini aç.

```sh
python3 -m http.server 8000 --directory docs
```

GitHub Pages yayın dizini `docs/`. Service worker, ilk başarılı yüklemenin ardından uygulamayı ve YÖK tablosunu çevrimdışı kullanıma hazırlar.

```sh
npm test
find docs tests -name '*.js' -exec node --check {} \;
```

## Gerekli bilgiler

Yok — tamamen çevrimdışı; üniversitenize özgü skala/dönüşüm tablosu varsa ekleyebiliriz.

## Lisans

[MIT](LICENSE)
