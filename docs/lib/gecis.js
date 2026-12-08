import {yuzdeye} from './not.js';
import {yuzlukKarsilik} from './donusum.js';

export const MEVZUAT = 'https://www.mevzuat.gov.tr/MevzuatMetin/yonetmelik/7.5.13948.pdf';
export const DURUM = Object.freeze({
  uygun: 'Uygun görünüyor',
  ret: 'Uygun değil',
  eksik: 'Belirsiz (eksik bilgi)',
  senato: 'Senato şartına bağlı'
});

const alintilar = {
  '6/1': 'lisans diploma programlarının ilk iki yarıyılı ile son iki yarıyılına yatay geçiş yapılamaz',
  '6/2': 'aynı diploma programlarında birinci öğretimden ikinci öğretime kontenjan sınırlaması olmaksızın yatay geçiş yapılabilir',
  '6/3': 'bulunduğu sınıfın ilk yüzde onuna girerek bir üst sınıfa geçen öğrenciler',
  '6/4': '90 veya üzeri olması veya kayıt olduğu yıldaki merkezi yerleştirme puanının',
  '6/6': 'bir puanı başvuru sırasında belgelemek şarttır',
  '7/7': 'bulundukları sınıftan daha alt sınıfa yatay geçiş başvurusu yapamaz',
  '9/2': 'ikinci yarıyıldan başlamak ve beşinci yarıyıl dahil olmak üzere',
  '9/5': 'en düşük taban puanından az olmaması şartı aranır',
  '9/6': 'yetenek sınavında da başarılı olma şartı aranır',
  '11/2': 'en az 100 üzerinden 60 olması şarttır',
  '11/3': 'taban puanına eşit veya yüksek olan adaylar',
  '11/5': 'ikinci yarıyıl için Ocak ayı',
  '11/6': 'Temmuz ayı içinde ilan edilir',
  'Ek Madde 1': 'hazırlık sınıfı da dahil olmak üzere yatay geçiş için başvuru yapabilir',
  '17/1': 'en erken üçüncü yarıyılın başında',
  '17/2': 'en üst %20’sinde bulunan öğrenciler',
  '17/2-c': 'ilgili yıldaki taban puanından az olmamak üzere',
  '17/3': 'aldığı tüm dersleri başarıyla tamamlaması gerekir',
  '17/4': 'bir defaya mahsus olmak üzere 100 üzerinden 65’e kadar düşebilir',
  '19/1': 'en erken üçüncü, en geç altıncı yarıyılın başında',
  '19/2': 'tüm kredili dersleri başarıyla tamamlamış',
  '19/3': 'en az 100 üzerinden 65 olması gerekir',
  '20/2': 'en az 100 üzerinden 60 olması şarttır'
};

const madde = (no, gerekce, durum = 'uygun') => ({no, gerekce, durum, alinti: alintilar[no]});
const kosul = (no, saglandi, evet, hayir, eksik) => saglandi == null
  ? madde(no, eksik, 'eksik') : saglandi ? madde(no, evet) : madde(no, hayir, 'ret');

function sonuc(ad, maddeler, bilgi = [], varsayilan = 'uygun') {
  const durum = ['ret', 'eksik'].find(durum => maddeler.some(madde => madde.durum === durum)) ?? varsayilan;
  return {ad, durum, maddeler, bilgi};
}

function puanKarsilastir(puan, taban) {
  // Yerleştirme puanlarında transkript notundan daha çok ondalık basamak olabilir.
  const ayris = deger => {
    const eslesme = /^(\d{1,5})(?:[.,](\d{1,8}))?$/.exec(String(deger ?? '').trim());
    return eslesme ? Number(eslesme[1]) * 100_000_000 + Number((eslesme[2] ?? '').padEnd(8, '0')) : null;
  };
  const aday = ayris(puan);
  const hedef = ayris(taban);
  return aday == null || hedef == null ? null : aday >= hedef;
}

const sayi = deger => Number(deger) > 0 && Number.isInteger(Number(deger)) ? Number(deger) : null;

export function gecisKontrolu(girdi, tablo) {
  const {duzey, hazirlik, hedefHazirlik, yabanciDil, dilBelgesi, yetenek, yetenekBasari,
    ogretim, hedefOgretim, bicim, hedefBicim, ilkOnUstSinif, ilkYirmi,
    tumDersler, krediliDersler, puan, taban, esdegerTaban, capTaban} = girdi;
  const onlisans = Number(duzey) === 2;
  const uzunluk = [2, 4, 5, 6].includes(Number(duzey)) ? Number(duzey) * 2 : null;
  const donem = sayi(girdi.hedefDonem ?? girdi.donem);
  const sinif = sayi(girdi.sinif);
  const hedefSinif = sayi(girdi.hedefSinif);
  const basvuruDonemi = sayi(girdi.donem);
  const myp = puanKarsilastir(puan, taban);
  const agno = Number(girdi.sistem) === 100 ? yuzdeye(girdi.agno)
    : yuzlukKarsilik(tablo, girdi.agno, girdi.yuvarlama);
  const esik = deger => agno == null ? null : agno >= deger * 100;

  const yatayOrtak = [];
  if (yabanciDil) yatayOrtak.push(kosul('6/6', dilBelgesi, 'Dil yeterliliği sağlanıyor.', 'Dil yeterliliği sağlanmıyor.', 'Dil yeterliliği belgesi gerekli.'));
  yatayOrtak.push(kosul('7/7', sinif && hedefSinif ? hedefSinif >= sinif : null,
    'Hedef sınıf mevcut sınıftan düşük değil.', 'Alt sınıfa başvuru yapılamaz.', 'Mevcut ve hedef sınıfı belirtin.'));

  const donemUygun = hazirlik || hedefHazirlik ? false : donem && uzunluk
    ? onlisans ? donem === 2 || donem === 3 : donem > 2 && donem <= uzunluk - 2 : null;
  const donemKosulu = kosul('6/1', donemUygun, 'Hedef yarıyıl başvuruya açık aralıkta.',
    'Hazırlık veya hedef yarıyıl için yarıyıl yasağı var.', 'Program süresini ve hedef yarıyılı belirtin.');
  if (onlisans) donemKosulu.alinti = 'önlisans diploma programlarının ilk yarıyılı ile son yarıyılına';
  if (hazirlik || hedefHazirlik) donemKosulu.alinti = 'Önlisans ve lisans diploma programlarının hazırlık sınıfına';
  const yatayGno = [donemKosulu, ...yatayOrtak];

  yatayGno.push(esik(60) !== true && myp
    ? madde('11/3', 'Merkezi yerleştirme puanı hedef tabanı karşılıyor.')
    : kosul('11/2', esik(60), 'AGNO 60 eşiğini karşılıyor.',
      'AGNO 60 altında ve taban puanı istisnası doğrulanmadı.', '100’lük AGNO karşılığı gerekli.'));

  if (ogretim === 'ikinci' && hedefOgretim === 'birinci') {
    yatayGno.push(kosul('6/3', ilkOnUstSinif, 'İlk %10 ve üst sınıfa geçiş istisnası sağlanıyor.',
      'İkinci öğretimden birinci öğretime geçiş istisnası sağlanmıyor.', 'İlk %10 ve üst sınıfa geçiş bilgisi gerekli.'));
  }
  if (bicim === 'uzaktan' && hedefBicim === 'orgun') {
    yatayGno.push(kosul('6/4', myp || esik(90), '90 eşiği veya merkezi puan şartı karşılanıyor.',
      'AGNO 90 altında ve hedef taban puanı karşılandığı doğrulanmadı.', 'AGNO veya merkezi puan bilgisi gerekli.'));
  }

  const kurumIci = [
    donemKosulu, ...yatayOrtak,
    kosul('9/2', donem ? donem >= 2 && donem <= 5 : null,
      'Hedef yarıyıl kontenjan aralığında.', 'Hedef yarıyıl 2–5 aralığının dışında.', 'Hedef yarıyıl gerekli.'),
    kosul('9/5', puanKarsilastir(puan, esdegerTaban), 'Merkezi puan, eşdeğer programların en düşük tabanını karşılıyor.',
      'Merkezi puan, eşdeğer programların en düşük tabanının altında.', 'Merkezi puan ve eşdeğer programların en düşük taban puanı gerekli.')
  ];
  if (ogretim === 'birinci' && hedefOgretim === 'ikinci' && girdi.ayniProgram) {
    kurumIci.push(madde('6/2', 'Aynı kurum ve programda ikinci öğretime geçişte kontenjan sınırı yoktur ve ikinci öğretim ücreti ödenir.'));
  }
  kurumIci.push(...yatayGno.filter(({no}) => no === '6/3' || no === '6/4'));
  if (yetenek) kurumIci.push(kosul('9/6', yetenekBasari, 'Yetenek sınavı şartı sağlanıyor.', 'Yetenek sınavı şartı sağlanmıyor.', 'Yetenek sınavı sonucu gerekli.'));

  const enErken = onlisans ? 2 : 3;
  const enGec = onlisans ? 3 : uzunluk - 3;
  const capMyp = puanKarsilastir(puan, capTaban);
  const cap = [
    kosul('17/1', basvuruDonemi && enGec ? basvuruDonemi >= enErken && basvuruDonemi <= enGec : null,
      'Başvuru yarıyılı uygun.', basvuruDonemi < enErken ? 'Başvuru için henüz erken.' : 'Başvuru süresi geçti.', 'Başvuru yarıyılını ve düzeyi belirtin.'),
    kosul('17/2', esik(70), 'AGNO 70 eşiğini karşılıyor.', 'AGNO 70 eşiğinin altında.', '100’lük AGNO karşılığı gerekli.'),
    ilkYirmi ? madde('17/2', 'Sınıf başarı sırası ilk %20 içinde.')
      : kosul('17/2-c', capMyp === true ? true : ilkYirmi === false ? capMyp : null,
        'Çift anadal hedefinin taban puanı karşılanıyor.', 'İlk %20 veya taban puanı şartı sağlanmıyor.', 'İlk %20 sırası veya çift anadal taban puanı bilgisi gerekli.'),
    kosul('17/3', tumDersler, 'Alınan tüm dersler başarıyla tamamlanmış.', 'Başarısız ders var.', 'Tüm derslerin başarı durumunu belirtin.')
  ];
  const yandal = [
    kosul('19/1', onlisans ? false : basvuruDonemi ? basvuruDonemi >= 3 && basvuruDonemi <= 6 : null,
      'Başvuru yarıyılı uygun.', onlisans ? 'Yandal başvuru kuralı lisans programları içindir.'
        : basvuruDonemi < 3 ? 'Başvuru için henüz erken.' : 'Başvuru süresi geçti.', 'Başvuru yarıyılı gerekli.'),
    kosul('19/2', krediliDersler ?? (tumDersler === true ? true : null), 'Tüm kredili dersler tamamlanmış.', 'Başarısız kredili ders var.', 'Kredili derslerin başarı durumunu belirtin.'),
    kosul('19/3', esik(65), 'AGNO 65 eşiğini karşılıyor.', 'AGNO 65 eşiğinin altında.', '100’lük AGNO karşılığı gerekli.')
  ];

  return [
    sonuc('Kurumlar arası yatay geçiş (GNO)', yatayGno,
      [
        'Md. 11/1 · Geçiş, aynı düzeydeki eşdeğer programlar arasında ve ilan edilen kontenjanlar içinde yapılır.',
        onlisans ? madde('11/5', '2. yarıyıl için Ocak, 3. yarıyıl için Temmuz ayında ilan edilir.')
          : madde('11/6', 'Lisans kontenjanları Temmuz ayında ilan edilir.')
      ]),
    sonuc('Merkezi yerleştirme puanıyla yatay geçiş', [
      kosul('Ek Madde 1', myp, 'Merkezi puan hedef tabanını karşılıyor. Hazırlık dahil başvuru yapılabilir. GNO şartı yoktur.',
        'Merkezi puan hedef tabanının altında.', 'Kayıt yılı merkezi puanı ve hedef taban puanı gerekli.'),
      ...yatayOrtak.filter(({no}) => no === '6/6' || (!hazirlik && !hedefHazirlik && no === '7/7'))
    ]),
    sonuc('Kurum içi yatay geçiş', kurumIci, [], 'senato'),
    sonuc('Çift anadal', cap, [madde('17/4', 'Mezuniyet için 70 gerekir. Ortalamanın bir kez 65’e kadar düşmesine izin verilir. İkinci kez 70 altına düşülürse kayıt silinir.')]),
    sonuc('Yandal', yandal, [madde('20/2', 'Devam için AGNO en az 60 olmalıdır.')])
  ];
}
