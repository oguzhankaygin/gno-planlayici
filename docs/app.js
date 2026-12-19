import {dersNotuBaslangic, dersNotuHesapla, kayitliDersNotu, tekrarSenaryosu} from './lib/ders-notu.js';
import {mufredatOku, mufredatIstemi, mufredatClaudeOku, mufredatPlani, ORNEK} from './lib/mufredat.js';
import {VARSAYILAN_SKALA, dersGecerli, goster, harfAnahtari, hedefHesapla, ortalamalar, yuzdeye} from './lib/not.js';
import {gerekenDortluk, TABLO_URL, YOK_KAYNAK, yuzlukKarsilik} from './lib/donusum.js';
import {DURUM, gecisKontrolu, MEVZUAT} from './lib/gecis.js';
import {claudeIstemi, claudeOku, csvOku, csvYaz, transkriptOku} from './lib/transkript.js';

const $ = id => document.getElementById(id);
function oge(tur, metin) {
  const eleman = document.createElement(tur);
  if (metin != null) eleman.textContent = metin;
  return eleman;
}
function dugme(metin, eylem) {
  const buton = oge('button', metin);
  buton.type = 'button';
  buton.addEventListener('click', eylem);
  return buton;
}
function etiket(metin, alan, onay = false) {
  const sonuc = oge('label');
  if (onay) {
    sonuc.className = 'onay';
    sonuc.append(alan, oge('span', metin));
  } else sonuc.append(oge('span', metin), alan);
  return sonuc;
}
function secim(secenekler, deger) {
  const alan = oge('select');
  for (const [anahtar, ad] of secenekler) alan.add(new Option(ad, anahtar));
  alan.value = deger ?? '';
  return alan;
}
function girdi(deger, {type = 'text', ...nitelikler} = {}) {
  const alan = oge('input');
  alan.type = type;
  Object.assign(alan, nitelikler);
  if (type === 'checkbox') alan.checked = Boolean(deger);
  else alan.value = deger ?? '';
  return alan;
}

const DEPO = 'gno-planlayici-v1';
const baslangic = () => ({
  dersNotu: dersNotuBaslangic(),
  mufredat: [], plan: {yariyil: 1, sinir: 30, kosullu: false}, dersler: [], senaryolar: [], skala: {...VARSAYILAN_SKALA}, krediTuru: 'ulusal',
  tekrar: 'son', yuvarlama: 'yuvarla', tema: 'sistem', alanlar: {}
});
let durum = baslangic();
try {
  const kayit = localStorage.getItem(DEPO);
  if (kayit) {
    durum = {...durum, ...JSON.parse(kayit)};
    durum.dersNotu = kayitliDersNotu(durum.dersNotu, durum.dersler);
    $('sakla').checked = true;
  }
} catch {
  $('genel-durum').textContent = 'Tarayıcıdaki kayıt okunamadı.';
}

const tabloYukle = fetch(TABLO_URL).then(yanit => {
  if (!yanit.ok) throw new Error('Dönüşüm tablosu yüklenemedi.');
  return yanit.json();
});
let tablo = {};
let tabloDurum = 'YÖK tablosu yükleniyor.';
let toplam;
let gecisSonuclari = [];
let senaryoSonuclari = [];
let hedefSonucu = '';
let donusumSonucu = '';
let onizleme = [];
let aktarimSirasi = 0;
const secenekler = () => Object.keys(durum.skala).map(harf => [harf, harf]);
const turAdi = () => durum.krediTuru === 'akts' ? 'AKTS' : 'Ulusal kredi';
const yuvarlamaAdi = () => durum.yuvarlama === 'kes' ? 'İki hanede kesme' : 'İki haneye yuvarlama';
const icerikAlanlari = ['hedef-agno', 'kalan-kredi', 'donusum-not', 'aktarim-donem'];

function sakla() {
  if (!$('sakla').checked) return;
  try {
    localStorage.setItem(DEPO, JSON.stringify(durum));
  } catch {
    $('genel-durum').textContent = 'Tarayıcı verileri kaydedemedi.';
  }
}
function guncelle() {
  hesaplariGoster();
  sakla();
}
function ayarlariGoster() {
  $('plan-yariyil').value = durum.plan.yariyil;
  $('plan-sinir').value = durum.plan.sinir;
  $('plan-kosullu').checked = durum.plan.kosullu;
  $('plan-giris').open = !durum.mufredat.length;
  $('tema').value = durum.tema;
  $('kredi-turu').value = durum.krediTuru;
  $('tekrar-kurali').value = durum.tekrar;
  $('yuvarlama').value = durum.yuvarlama;
  document.documentElement.dataset.tema = durum.tema;
  for (const id of icerikAlanlari) $(id).value = durum.alanlar[id] ?? (id === 'aktarim-donem' ? '1' : '');
}

const sekmeler = [...document.querySelectorAll('[role="tab"]')];
function sekmeAc(secili, odak = false) {
  for (const sekme of sekmeler) {
    const aktif = sekme === secili;
    sekme.setAttribute('aria-selected', aktif);
    sekme.tabIndex = aktif ? 0 : -1;
    $(sekme.getAttribute('aria-controls')).hidden = !aktif;
  }
  if (secili.id === 'sekme-final') finalFormu();
  if (odak) secili.focus();
}
for (const [i, sekme] of sekmeler.entries()) {
  sekme.addEventListener('click', () => sekmeAc(sekme));
  sekme.addEventListener('keydown', olay => {
    const yon = {ArrowRight: (i + 1) % sekmeler.length, ArrowLeft: (i + sekmeler.length - 1) % sekmeler.length,
      Home: 0, End: sekmeler.length - 1}[olay.key];
    if (yon == null) return;
    olay.preventDefault();
    sekmeAc(sekmeler[yon], true);
  });
}

function dersTablosu(hedef, kayitlar, sil) {
  hedef.replaceChildren();
  if (!kayitlar.length) return;
  const tablo = oge('table');
  tablo.className = 'ders-tablosu';
  tablo.setAttribute('aria-label', hedef === $('ders-tablosu') ? 'Derslerim' : 'Aktarılacak dersler');
  const baslik = tablo.createTHead().insertRow();
  for (const ad of ['Ders adı', 'Kod', 'Kredi', 'Not', 'Dönem', 'Tekrar', 'İşlem']) {
    const th = oge('th', ad);
    th.scope = 'col';
    baslik.append(th);
  }
  const govde = tablo.createTBody();
  for (const [i, {ders, kontrol}] of kayitlar.entries()) {
    const satir = govde.insertRow();
    if (kontrol) satir.className = 'kontrol';
    const alanlar = [
      ['ad', 'Ders adı', girdi(ders.ad, {maxLength: 160, required: true})],
      ['kod', 'Kod', girdi(ders.kod, {maxLength: 32})],
      ['kredi', 'Kredi', girdi(ders.kredi, {inputMode: 'decimal', maxLength: 6, required: true})],
      ['harf', 'Not', secim([['', 'Seç'], ...secenekler(), ...(ders.harf && !Object.hasOwn(durum.skala, ders.harf) ? [[ders.harf, ders.harf]] : [])], ders.harf)],
      ['donem', 'Dönem', girdi(ders.donem, {type: 'number', min: 1, max: 14, required: true})],
      ['tekrar', 'Tekrar', girdi(ders.tekrar, {type: 'checkbox'})]
    ];
    for (const [anahtar, ad, alan] of alanlar) {
      alan.addEventListener('input', () => {
        ders[anahtar] = anahtar === 'tekrar' ? alan.checked : alan.value;
        if (hedef === $('ders-tablosu')) {
          senaryoDersSecimleriniGuncelle();
          guncelle();
        }
      });
      satir.insertCell().append(etiket(ad, alan, anahtar === 'tekrar'));
    }
    const buton = dugme('Sil', () => sil(i));
    buton.setAttribute('aria-label', `${i + 1}. ders satırını sil`);
    const islem = satir.insertCell();
    if (kontrol) islem.append(oge('div', 'Kontrol et'));
    islem.append(buton);
  }
  hedef.append(tablo);
}

function dersleriGoster() {
  $('ders-bos').hidden = !!durum.dersler.length;
  dersTablosu($('ders-tablosu'), durum.dersler.map(ders => ({ders})), i => {
    durum.dersler.splice(i, 1);
    const secili = Number(durum.dersNotu.ders);
    if (secili === i) durum.dersNotu = dersNotuBaslangic();
    else if (secili > i) durum.dersNotu.ders = String(secili - 1);
    for (const senaryo of durum.senaryolar) {
      senaryo.tekrarlar = senaryo.tekrarlar.filter(tekrar => tekrar.ders !== i);
      for (const tekrar of senaryo.tekrarlar) if (tekrar.ders > i) tekrar.ders--;
    }
    dersleriGoster();
    senaryolariGoster();
    guncelle();
    ($('ders-tablosu').querySelectorAll('tr td:first-child input')[i] ?? $('ders-ekle')).focus();
  });
}
$('ders-ekle').addEventListener('click', () => {
  durum.dersler.push({ad: '', kod: '', kredi: '', harf: '', donem: 1, tekrar: false});
  dersleriGoster();
  senaryoDersSecimleriniGuncelle();
  guncelle();
  $('ders-tablosu').querySelector('tbody tr:last-child input').focus();
});

function skalayiGoster() {
  const liste = $('skala-listesi');
  liste.replaceChildren();
  for (const [harf, puan] of Object.entries(durum.skala)) {
    const alan = girdi(puan == null ? '' : goster(puan), {inputMode: 'decimal', maxLength: 5, placeholder: 'Puansız'});
    alan.addEventListener('change', () => {
      const deger = yuzdeye(alan.value, 400);
      if (alan.value.trim() && deger == null) {
        alan.value = durum.skala[harf] == null ? '' : goster(durum.skala[harf]);
        $('skala-durum').textContent = 'Puan 0–4 arasında ve en fazla iki ondalıklı olmalı.';
        return;
      }
      durum.skala[harf] = deger;
      $('skala-durum').textContent = `${harf} güncellendi.`;
      guncelle();
    });
    liste.append(etiket(harf, alan));
  }
}
$('skala-formu').addEventListener('submit', olay => {
  olay.preventDefault();
  const form = olay.currentTarget;
  const harf = harfAnahtari(form.elements.harf.value);
  const puan = form.elements.puan.value.trim();
  const deger = yuzdeye(puan, 400);
  if (!/^[\p{L}\p{N}][\p{L}\p{N}/+-]{0,15}$/u.test(harf) || (puan && deger == null)) {
    $('skala-durum').textContent = 'Geçerli bir harf notu ve 0–4 arasında bir puan gir, puansız not için puanı boş bırak.';
    return;
  }
  durum.skala[harf] = deger;
  form.reset();
  $('skala-durum').textContent = `${harf} skalaya kaydedildi.`;
  skalayiGoster();
  dersleriGoster();
  senaryolariGoster();
  onizlemeyiGoster();
  guncelle();
});

const senaryoDersleri = () => [['-1', 'Ders seç'], ...durum.dersler.flatMap((ders, i) =>
  dersGecerli(ders, durum.skala) ? [[String(i), ders.kod ? `${ders.kod} · ${ders.ad}` : ders.ad]] : [])];
function senaryoDersSecimleriniGuncelle() {
  const secenekler = senaryoDersleri();
  const tekrarlar = durum.senaryolar.flatMap(s => s.tekrarlar);
  for (const [i, sec] of $('senaryolar').querySelectorAll('select[data-ders]').entries()) {
    const deger = String(tekrarlar[i].ders);
    sec.replaceChildren(...secenekler.map(([id, ad]) => new Option(ad, id)));
    sec.value = secenekler.some(([id]) => id === deger) ? deger : '-1';
  }
}
function senaryolariGoster() {
  const hedef = $('senaryolar');
  hedef.replaceChildren();
  for (const [i, senaryo] of durum.senaryolar.entries()) {
    const bolum = oge('article');
    bolum.className = 'senaryo';
    const baslik = oge('div');
    baslik.className = 'satir';
    baslik.append(oge('h3', `Senaryo ${i + 1}`), dugme('Senaryoyu sil', () => {
      durum.senaryolar.splice(i, 1);
      senaryolariGoster();
      guncelle();
      $('senaryo-ekle').focus();
    }));
    bolum.append(baslik);
    for (const [j, tekrar] of senaryo.tekrarlar.entries()) {
      const satir = oge('div');
      satir.className = 'alanlar';
      const ders = secim(senaryoDersleri(), String(tekrar.ders));
      ders.dataset.ders = '';
      if (!ders.value) ders.value = '-1';
      const harf = secim([['', 'Seç'], ...secenekler()], tekrar.harf);
      ders.addEventListener('change', () => { tekrar.ders = Number(ders.value); guncelle(); });
      harf.addEventListener('change', () => { tekrar.harf = harf.value; guncelle(); });
      satir.append(etiket('Tekrar edilecek ders', ders), etiket('Yeni not', harf), dugme('Tekrarı sil', () => {
        senaryo.tekrarlar.splice(j, 1);
        senaryolariGoster();
        guncelle();
        bolumDugmesi(i).focus();
      }));
      bolum.append(satir);
    }
    const ekle = dugme('Tekrar ekle', () => {
      senaryo.tekrarlar.push({ders: -1, harf: ''});
      senaryolariGoster();
      guncelle();
      $('senaryolar').children[i].querySelector('.alanlar:last-of-type select')?.focus();
    });
    ekle.dataset.ekle = '';
    const sonuc = oge('p');
    sonuc.className = 'sonuc';
    sonuc.setAttribute('role', 'status');
    bolum.append(ekle, sonuc);
    hedef.append(bolum);
  }
}
const bolumDugmesi = i => $('senaryolar').children[i].querySelector('[data-ekle]');
$('senaryo-ekle').addEventListener('click', () => {
  durum.senaryolar.push({tekrarlar: [{ders: -1, harf: ''}]});
  senaryolariGoster();
  guncelle();
  $('senaryolar').lastElementChild.querySelector('select').focus();
});

const evetHayir = [['', 'Bilmiyorum'], ['evet', 'Evet'], ['hayir', 'Hayır']];
const ogretimler = [['birinci', 'Birinci öğretim'], ['ikinci', 'İkinci öğretim']];
const bicimler = [['orgun', 'Örgün'], ['uzaktan', 'Açık / uzaktan']];
const notSistemleri = [['4', '4’lük'], ['100', '100’lük']];
const duzeyler = [['2', 'Önlisans'], ['4', 'Lisans (4 yıl)'], ['5', 'Lisans (5 yıl)'], ['6', 'Lisans (6 yıl)']];
const gecisVarsayilan = {
  duzey: '4', sistem: '4', ogretim: 'birinci', hedefOgretim: 'birinci', bicim: 'orgun', hedefBicim: 'orgun'
};
const gecisAlanlari = [
  ['Mevcut program', [
    ['duzey', 'Program düzeyi', duzeyler], ['donem', 'Bulunduğun / başvurduğun yarıyıl', 'tam', 14],
    ['sinif', 'Bulunduğun sınıf', 'tam', 6], ['hazirlik', 'Hazırlıktayım', 'onay'],
    ['sistem', 'AGNO sistemi', notSistemleri], ['agno', 'AGNO', 'ondalik'],
    ['ogretim', 'Öğretim', ogretimler], ['bicim', 'Eğitim biçimi', bicimler],
    ['puan', 'Kayıt yılı merkezi yerleştirme puanı', 'ondalik']
  ]],
  ['Yatay geçiş hedefi', [
    ['hedefDonem', 'Hedef yarıyıl', 'tam', 14], ['hedefSinif', 'Hedef sınıf', 'tam', 6],
    ['hedefHazirlik', 'Hedef hazırlık sınıfı', 'onay'], ['hedefOgretim', 'Hedef öğretim', ogretimler],
    ['hedefBicim', 'Hedef eğitim biçimi', bicimler], ['taban', 'Hedef programın kayıt yılındaki taban puanı', 'ondalik'],
    ['esdegerTaban', 'Eşdeğer yurt içi programların en düşük taban puanı', 'ondalik'],
    ['ayniProgram', 'Aynı kurum ve aynı program', 'onay'],
    ['ilkOnUstSinif', 'İlk %10’dayım ve üst sınıfa geçtim', evetHayir],
    ['yabanciDil', 'Hedefte kısmen veya tamamen yabancı dilde eğitim var', 'onay'],
    ['dilBelgesi', 'Dil yeterliliği sağlandı', evetHayir],
    ['yetenek', 'Kurum içi hedef yetenek sınavıyla alıyor', 'onay'],
    ['yetenekBasari', 'Yetenek sınavı başarılı', evetHayir]
  ]],
  ['Çift anadal ve yandal', [
    ['tumDersler', 'Tüm dersler başarılı', evetHayir], ['krediliDersler', 'Tüm kredili dersler başarılı', evetHayir],
    ['ilkYirmi', 'Sınıfın ilk %20’sindeyim', evetHayir], ['capTaban', 'Çift anadal hedefinin ilgili yıldaki taban puanı', 'ondalik']
  ]]
];
const gecisAlanElemanlari = new Map();
function gecisFormunuGoster() {
  const form = $('gecis-formu');
  form.replaceChildren();
  gecisAlanElemanlari.clear();
  for (const [ad, alanlar] of gecisAlanlari) {
    const grup = oge('fieldset');
    const sira = oge('div');
    sira.className = 'alanlar';
    for (const [anahtar, metin, tur, ust] of alanlar) {
      const deger = durum.alanlar[anahtar] ?? gecisVarsayilan[anahtar];
      const onay = tur === 'onay';
      const alan = Array.isArray(tur) ? secim(tur, deger)
        : girdi(deger, onay ? {type: 'checkbox'} : tur === 'tam'
          ? {type: 'number', min: 1, max: ust} : {inputMode: 'decimal', maxLength: 14});
      alan.name = anahtar;
      alan.addEventListener('input', () => {
        durum.alanlar[anahtar] = onay ? alan.checked : alan.value;
        guncelle();
      });
      gecisAlanElemanlari.set(anahtar, alan);
      sira.append(etiket(metin, alan, onay));
    }
    if (ad === 'Mevcut program') sira.append(dugme('AGNO’mu kullan', () => {
      if (toplam.agno == null) {
        $('gecis-durum').textContent = 'Önce ortalamaya giren bir ders ekle.';
        return;
      }
      durum.alanlar.agno = goster(toplam.agno);
      durum.alanlar.sistem = '4';
      gecisAlanElemanlari.get('agno').value = durum.alanlar.agno;
      gecisAlanElemanlari.get('sistem').value = '4';
      guncelle();
    }));
    grup.append(oge('legend', ad), sira);
    form.append(grup);
  }
}
$('gecis-formu').addEventListener('submit', olay => olay.preventDefault());

function gecisSonucunuGoster() {
  const veri = {...gecisVarsayilan, ...durum.alanlar, yuvarlama: durum.yuvarlama};
  for (const [, alanlar] of gecisAlanlari) {
    for (const [anahtar, , tur] of alanlar) {
      if (tur === evetHayir) veri[anahtar] = {evet: true, hayir: false}[veri[anahtar]];
    }
  }
  gecisSonuclari = gecisKontrolu(veri, tablo);
  const sonuc = $('gecis-sonuclar');
  sonuc.replaceChildren();
  for (const yol of gecisSonuclari) {
    const kart = oge('article');
    kart.className = 'sonuc-karti';
    const etiket = oge('strong', DURUM[yol.durum]);
    etiket.className = `durum-${yol.durum}`;
    const liste = oge('ul');
    for (const madde of [...yol.maddeler, ...yol.bilgi]) liste.append(oge('li', maddeMetni(madde)));
    kart.append(oge('h3', yol.ad), etiket, liste);
    sonuc.append(kart);
  }
  $('gecis-durum').textContent = gecisSonuclari.map(yol => `${yol.ad} · ${DURUM[yol.durum]}`).join(' / ');
}
const maddeMetni = bilgi => typeof bilgi === 'string' ? bilgi
  : `${bilgi.no.startsWith('Ek ') ? '' : 'Md. '}${bilgi.no} · ${bilgi.gerekce} “${bilgi.alinti}”`;

function hesaplariGoster() {
  toplam = ortalamalar(durum.dersler, durum);
  $('agno').textContent = goster(toplam.agno);
  $('kredi').textContent = `${goster(toplam.kredi)} ${durum.krediTuru === 'akts' ? 'AKTS' : ''}`.trim();
  const karsilik = toplam.agno == null ? null : yuzlukKarsilik(tablo, toplam.agno / 100);
  $('yuzluk').textContent = karsilik == null && toplam.agno != null ? tabloDurum || 'Tabloda karşılığı yok' : goster(karsilik);

  const eksik = durum.dersler.filter(ders => !dersGecerli(ders, durum.skala)).length;
  $('ders-uyari').textContent = eksik ? `${eksik} dersin adı, kredisi, dönemi veya notu eksik ya da geçersiz. Bu dersler hesap dışında.` : '';
  $('yno').replaceChildren(...(toplam.yno.length
    ? toplam.yno.map(donem => oge('li', `${donem.donem}. dönem · ${goster(donem.ortalama)}`))
    : [oge('li', 'Henüz dönem ortalaması yok.')] ));

  const hedef = hedefHesapla(toplam, $('hedef-agno').value, $('kalan-kredi').value, durum.yuvarlama);
  hedefSonucu = hedef
    ? hedef.ulasabilir ? `Kalan kredilerde en az ${goster(hedef.gereken)} ortalama gerekir.`
      : `Hedefe ulaşılamaz. 4,00 alsan bile AGNO en fazla ${goster(hedef.enFazla)} olur.`
    : '';
  $('hedef-sonuc').textContent = hedefSonucu || '0–4 arasında hedef AGNO ve sıfırdan büyük kalan kredi gir.';

  $('senaryo-ekle').disabled = senaryoDersleri().length < 2;
  $('senaryo-durum').textContent = $('senaryo-ekle').disabled ? 'Senaryo oluşturmak için önce bir ders ekle.' : '';
  const enSonDonem = Math.max(1, ...toplam.yno.map(donem => donem.donem));
  senaryoSonuclari = durum.senaryolar.map(({tekrarlar}, i) => {
    const kayitlar = tekrarlar.flatMap(({ders, harf}) => {
      const kaynak = durum.dersler[ders];
      return kaynak && dersGecerli(kaynak, durum.skala) && Object.hasOwn(durum.skala, harf)
        ? [{...kaynak, harf, donem: Math.min(14, enSonDonem + 1), tekrar: true}] : [];
    });
    const sonuc = ortalamalar([...durum.dersler, ...kayitlar], durum).agno;
    const fark = toplam.agno == null || sonuc == null ? null : sonuc - toplam.agno;
    const metin = kayitlar.length && kayitlar.length === tekrarlar.length
      ? `AGNO ${goster(sonuc)} · Fark ${fark > 0 ? '+' : ''}${goster(fark)}` : '';
    $('senaryolar').children[i].querySelector('[role="status"]').textContent = metin || 'Her tekrar için ders ve yeni not seç.';
    return metin;
  });

  const girilen = $('donusum-not').value;
  const dortluk = yuzdeye(girilen, 400, durum.yuvarlama);
  const yuzluk = yuzlukKarsilik(tablo, girilen, durum.yuvarlama);
  donusumSonucu = dortluk == null ? '' : `${goster(dortluk)} → ${yuzluk == null ? tabloDurum || 'Tabloda karşılığı yok' : goster(yuzluk)} (${yuvarlamaAdi()})`;
  $('donusum-sonuc').textContent = donusumSonucu || '0–4 arasında bir not gir.';
  gecisSonucunuGoster();
  planiGoster();
}

$('donusum-kullan').addEventListener('click', () => {
  durum.alanlar['donusum-not'] = toplam.agno == null ? '' : goster(toplam.agno);
  $('donusum-not').value = durum.alanlar['donusum-not'];
  guncelle();
  if (toplam.agno == null) $('donusum-sonuc').textContent = 'Önce ortalamaya giren bir ders ekle.';
});
for (const [id, anahtar] of [['kredi-turu', 'krediTuru'], ['tekrar-kurali', 'tekrar'], ['yuvarlama', 'yuvarlama'], ['tema', 'tema']]) {
  $(id).addEventListener('change', () => {
    durum[anahtar] = $(id).value;
    document.documentElement.dataset.tema = durum.tema;
    guncelle();
  });
}
for (const id of icerikAlanlari) $(id).addEventListener('input', () => {
  durum.alanlar[id] = $(id).value;
  guncelle();
});

function onizlemeyiGoster() {
  $('onizleme').hidden = !onizleme.length;
  dersTablosu($('onizleme-dersler'), onizleme, i => {
    onizleme.splice(i, 1);
    onizlemeyiGoster();
  });
}
function aktarimSonucu(sonuc, bos = 'Aktarılabilir ders bulunamadı.') {
  onizleme = sonuc.satirlar;
  onizlemeyiGoster();
  const kontrol = onizleme.filter(satir => satir.kontrol).length;
  $('aktarim-durum').textContent = sonuc.hata ??
    (onizleme.length ? `${onizleme.length} ders önizlemede. ${sonuc.atlanan} satır atlandı.${kontrol ? ` ${kontrol} satırı kontrol et.` : ''}`
      : `${bos} ${sonuc.atlanan} satır atlandı.`);
}
$('csv-dosya').addEventListener('change', async olay => {
  const dosya = olay.currentTarget.files[0];
  olay.currentTarget.value = '';
  if (!dosya) return;
  const sira = ++aktarimSirasi;
  try {
    if (dosya.size > 400_000) throw new Error('Dosya çok büyük.');
    const metin = await dosya.text();
    if (sira === aktarimSirasi) aktarimSonucu(csvOku(metin, durum.skala));
  } catch {
    if (sira === aktarimSirasi) aktarimSonucu({satirlar: [], hata: 'CSV okunamadı veya dosya 100.000 karakter sınırını aşıyor.'});
  }
});
$('csv-indir').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csvYaz(durum.dersler.filter(ders => dersGecerli(ders, durum.skala)))], {type: 'text/csv;charset=utf-8'}));
  const bag = oge('a');
  bag.href = url;
  bag.download = 'gno-derslerim.csv';
  bag.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('yerel-ayristir').addEventListener('click', () => {
  aktarimSirasi++;
  aktarimSonucu(transkriptOku($('transkript-metin').value, {...durum, donem: $('aktarim-donem').value}));
});
$('claude-onizle').addEventListener('click', () => {
  aktarimSirasi++;
  aktarimSonucu(claudeOku($('claude-yanit').value, $('transkript-metin').value, durum.skala));
});
$('onizleme-ekle').addEventListener('click', () => {
  const gecerli = onizleme.filter(({ders}) => dersGecerli(ders, durum.skala));
  if (gecerli.length !== onizleme.length) {
    $('aktarim-durum').textContent = `${onizleme.length - gecerli.length} satırı düzelt veya önizlemeden sil.`;
    return;
  }
  durum.dersler.push(...gecerli.map(({ders}) => ders));
  onizleme = [];
  onizlemeyiGoster();
  dersleriGoster();
  senaryoDersSecimleriniGuncelle();
  guncelle();
  $('aktarim-durum').textContent = `${gecerli.length} ders Derslerim listesine eklendi.`;
});

async function kopyala(metin, alan, etiket, mesaj, basarili, guncel = () => true) {
  const kaynak = durum;
  try {
    await navigator.clipboard.writeText(metin);
    if (kaynak !== durum || !guncel()) return;
    $(etiket).hidden = true;
    $(mesaj).textContent = basarili;
  } catch {
    if (kaynak !== durum || !guncel()) return;
    $(etiket).hidden = false;
    $(alan).value = metin;
    $(alan).focus();
    $(alan).select();
    $(mesaj).textContent = 'Otomatik kopyalama kullanılamadı. Seçili metni elle kopyala.';
  }
}
$('claude-ac').addEventListener('click', () => {
  const metin = $('transkript-metin').value;
  if (!metin.trim()) {
    $('aktarim-durum').textContent = 'Önce transkript metnini yapıştır.';
    return;
  }
  const istem = claudeIstemi(metin, turAdi(), Number($('aktarim-donem').value), durum.skala);
  if (!istem) {
    $('aktarim-durum').textContent = 'Transkript 100.000 karakterden uzun.';
    return;
  }
  window.open('https://claude.ai/new', '_blank', 'noopener,noreferrer');
  void kopyala(istem, 'istem', 'istem-etiket', 'aktarim-durum', 'İstem kopyalandı. Claude’a yapıştır ve JSON yanıtını buraya getir.');
});

const donemAdi = n => `${n}. yarıyıl · ${n % 2 ? 'Güz' : 'Bahar'}`;
for (let n = 1; n <= 14; n++) $('plan-yariyil').add(new Option(donemAdi(n), n));
for (const id of ['yariyil', 'sinir', 'kosullu']) {
  const alan = $('plan-' + id);
  alan.addEventListener('input', () => {
    durum.plan[id] = alan.type === 'checkbox' ? alan.checked : alan.value;
    guncelle();
  });
}

function planYukle({dersler, atlanan, hata}, ornek = false) {
  if (!dersler.length) {
    $('plan-durum').textContent = hata ?? `Ders bulunamadı. ${atlanan} satır atlandı.`;
    return;
  }
  if (durum.mufredat.length && !window.confirm('Mevcut müfredat ve elle işaretlenen dersler değiştirilsin mi?')) return;
  durum.mufredat = dersler;
  durum.ornek = ornek;
  $('plan-durum').textContent = `${dersler.length} ders yüklendi. ${atlanan} satır atlandı.`;
  $('plan-giris').open = false;
  $('plan-kontrol').open = false;
  guncelle();
  $('plan-yariyil').focus();
}
$('plan-oku').addEventListener('click', () => planYukle(mufredatOku($('plan-metin').value)));
$('plan-ornek').addEventListener('click', () => planYukle(mufredatOku(ORNEK), true));
$('plan-dogrula').addEventListener('click', () =>
  planYukle(mufredatClaudeOku($('plan-yanit').value, $('plan-metin').value)));
$('plan-ac').addEventListener('click', () => {
  const metin = $('plan-metin').value;
  const istem = mufredatIstemi(metin);
  if (!metin.trim() || !istem) {
    $('plan-durum').textContent = 'Önce en fazla 100.000 karakterlik müfredat metnini yapıştır.';
    return;
  }
  window.open('https://claude.ai/new', '_blank', 'noopener,noreferrer');
  void kopyala(istem, 'plan-istem', 'plan-etiket', 'plan-durum', 'İstem kopyalandı. Claude’a yapıştır ve JSON yanıtını buraya getir.');
});

const dersAdi = d => [d.kod, d.ad].filter(Boolean).join(' · ');
const kosulAdi = gruplar => gruplar.map(g => g.join(' veya ')).join(', ');
const yukAdi = d => `${d.akts} AKTS · ${d.kredi} kredi`;
const kalanAdi = d => `${d.sayi} ders yeri · ${yukAdi(d)}`;
let plan;
function planMetni(ekle) {
  ekle('h3', 'Mezuniyete kalan');
  ekle('p', 'Toplam · ' + kalanAdi(plan.toplam));
  ekle('p', 'Zorunlu · ' + kalanAdi(plan.zorunlu));
  ekle('p', 'Seçmeli · ' + kalanAdi(plan.secmeli));
  ekle('h3', 'Bu dönem alınabilir');
  ekle('p', donemAdi(durum.plan.yariyil));
  for (const d of plan.alinabilir) ekle('li', (d.oncelikli ? 'Öncelikli · ' : '') + dersAdi(d) + ' · ' + yukAdi(d));
  if (!plan.alinabilir.length) ekle('p', 'Bu dönem için ders yok.');
  ekle('h3', 'Önkoşulu eksik');
  for (const d of plan.eksik) ekle('li', dersAdi(d) + ' için ' + kosulAdi(d.eksik));
  if (!plan.eksik.length) ekle('p', 'Eksik önkoşul yok.');
  ekle('h3', 'Kritik zincir');
  if (plan.dongu) ekle('p', 'Önkoşul döngüsü bulundu. Zincirin tamamı hesaplanamadı.');
  if (plan.zincir.length) ekle('p', plan.zincir.join(' → '));
  if (!plan.toplam.sayi) { ekle('p', 'Tüm dersler tamamlandı.'); return; }
  ekle('h3', 'En erken mezuniyet yarıyılı tahmini');
  ekle('p', plan.mezuniyet ? donemAdi(plan.mezuniyet) + ' · Dönem başına en fazla ' + durum.plan.sinir + ' AKTS'
    : 'AKTS sınırı veya eksik önkoşullar nedeniyle tahmin hesaplanamadı.');
  for (const t of plan.takvim) ekle('li', donemAdi(t.yariyil) + ' · ' + t.dersler.map(d => d.kod || d.ad).join(', '));
}

function planiGoster() {
  $('plan-icerik').hidden = !durum.mufredat.length;
  $('plan-kurgu').hidden = !durum.ornek;
  const hedef = $('plan-sonuc');
  const liste = $('plan-dersler');
  hedef.replaceChildren();
  liste.replaceChildren();
  $('plan-ozet').textContent = '';
  plan = null;
  if (!durum.mufredat.length) return;
  plan = mufredatPlani(durum.mufredat, {...durum, ...durum.plan});
  $('plan-ozet').textContent = `${plan.alinabilir.length} ders alınabilir · ${plan.toplam.akts} AKTS kaldı`;
  for (const [i, d] of plan.satirlar.entries()) {
    const satir = oge('div');
    satir.className = 'satir';
    const alan = girdi(d.gectim, {type: 'checkbox'});
    alan.setAttribute('aria-label', dersAdi(d) + ' dersini geçtim');
    alan.addEventListener('change', () => {
      durum.mufredat[i].gectim = alan.checked;
      guncelle();
      liste.children[i].querySelector('input').focus({preventScroll: true});
    });
    const bilgi = [dersAdi(d), donemAdi(d.yariyil), d.tur === 'secmeli' ? 'Seçmeli' : 'Zorunlu',
      yukAdi(d), kosulAdi(d.onkosul), d.harf, d.durum].filter(Boolean);
    satir.append(oge('span', bilgi.join(' · ')), etiket('Geçtim', alan, true));
    liste.append(satir);
  }
  planMetni((tur, metin) => {
    if (tur !== 'li') hedef.append(oge(tur, metin));
    else {
      if (hedef.lastElementChild?.tagName !== 'UL') hedef.append(oge('ul'));
      hedef.lastElementChild.append(oge('li', metin));
    }
  });
}


function depoyuBosalt() {
  try {
    localStorage.removeItem(DEPO);
    return true;
  } catch {
    $('genel-durum').textContent = 'Tarayıcıdaki kayıt silinemedi.';
    return false;
  }
}
$('sakla').addEventListener('change', () => {
  if ($('sakla').checked) sakla();
  else depoyuBosalt();
});
$('sil').addEventListener('click', () => {
  if (!window.confirm('Dersler, müfredat, senaryolar, ayarlar ve içe aktarma metinleri silinsin mi?')) return;
  const silindi = depoyuBosalt();
  durum = baslangic();
  aktarimSirasi++;
  onizleme = [];
  $('sakla').checked = false;
  for (const id of ['plan-metin', 'plan-istem', 'plan-yanit', 'transkript-metin', 'claude-yanit', 'istem', 'ozet-metin', 'csv-dosya']) $(id).value = '';
  for (const id of ['plan-etiket', 'istem-etiket', 'ozet-etiket']) $(id).hidden = true;
  for (const id of ['plan-durum', 'aktarim-durum', 'skala-durum']) $(id).textContent = '';
  $('baski').replaceChildren();
  $('skala-formu').reset();
  uygulamayiGoster();
  if (silindi) $('genel-durum').textContent = 'Veriler silindi.';
});

function ozetHazirla() {
  const satirlar = [];
  const baski = $('baski');
  baski.replaceChildren();
  const ekle = (tur, metin) => {
    baski.append(oge(tur, metin));
    const kacir = metin.replace(/[\\`*_\[\]<>#]/g, '\\$&').replace(/[\r\n]+/g, ' ');
    satirlar.push(`${{h1: '# ', h2: '## ', h3: '### '}[tur] ?? ''}${kacir}`);
  };
  const kaynak = (ad, url) => {
    baski.append(oge('p', `${ad} · ${url}`));
    satirlar.push(`[${ad}](${url})`);
  };
  ekle('h1', 'GNO Planlayıcı');
  ekle('p', `AGNO ${goster(toplam.agno)} · ${turAdi()} ${goster(toplam.kredi)} · ${yuvarlamaAdi()}`);
  if (toplam.agno != null && !tabloDurum) {
    const yuzluk = yuzlukKarsilik(tablo, toplam.agno / 100);
    ekle('p', `YÖK 100’lük karşılığı · ${yuzluk == null ? 'Tabloda karşılığı yok' : goster(yuzluk)}`);
  }
  const dersler = durum.dersler.filter(ders => dersGecerli(ders, durum.skala));
  if (dersler.length) {
    ekle('h2', 'Derslerim');
    for (const ders of dersler) ekle('p', `${ders.ad}${ders.kod ? ` (${ders.kod})` : ''} · ${ders.kredi} kredi · ${ders.harf} · ${ders.donem}. dönem${ders.tekrar ? ' · Tekrar' : ''}`);
    ekle('h2', 'Dönem ortalamaları');
    for (const donem of toplam.yno) ekle('p', `${donem.donem}. dönem · ${goster(donem.ortalama)}`);
  }
  if (plan) {
    ekle('h2', 'Müfredat ve önkoşul planı' + (durum.ornek ? ' · Kurgusal örnek' : ''));
    planMetni((tur, metin) => ekle(tur === 'li' ? 'p' : tur, metin));
  }
  if (hedefSonucu || senaryoSonuclari.some(Boolean)) {
    ekle('h2', 'Hedef ve senaryo');
    if (hedefSonucu) ekle('p', hedefSonucu);
    senaryoSonuclari.forEach((sonuc, i) => { if (sonuc) ekle('p', `Senaryo ${i + 1} · ${sonuc}`); });
  }
  if (donusumSonucu && !tabloDurum) {
    ekle('h2', '100’lük karşılık');
    ekle('p', donusumSonucu);
  }
  if (toplam.agno != null || donusumSonucu) kaynak('YÖK dönüşüm tablosu', YOK_KAYNAK);
  if (gecisAlanlari.some(([, alanlar]) => alanlar.some(([anahtar]) => durum.alanlar[anahtar]))) {
    ekle('h2', 'Geçiş ön kontrolü');
    for (const yol of gecisSonuclari) {
      ekle('h3', yol.ad);
      ekle('p', DURUM[yol.durum]);
      for (const madde of [...yol.maddeler, ...yol.bilgi]) ekle('p', maddeMetni(madde));
    }
    kaynak('Yönetmelik', MEVZUAT);
  }
  return satirlar.join('\n\n');
}

$('ozet-kopyala').addEventListener('click', () =>
  void kopyala(ozetHazirla(), 'ozet-metin', 'ozet-etiket', 'genel-durum', 'Markdown özeti kopyalandı.'));
$('yazdir').addEventListener('click', () => { ozetHazirla(); window.print(); });
window.addEventListener('beforeprint', ozetHazirla);

function uygulamayiGoster() {
  ayarlariGoster();
  finalFormu();
  dersleriGoster();
  skalayiGoster();
  senaryolariGoster();
  gecisFormunuGoster();
  onizlemeyiGoster();
  hesaplariGoster();
}

$('tablo-kaynak').href = YOK_KAYNAK;
for (const bag of document.querySelectorAll('.mevzuat-kaynak')) bag.href = MEVZUAT;
uygulamayiGoster();
tabloYukle.then(veri => {
  tablo = veri;
  tabloDurum = '';
  for (const esik of [60, 65, 70, 90]) {
    const kart = oge('div');
    kart.append(oge('dt', `${esik}/100 için`), oge('dd', goster(gerekenDortluk(tablo, esik))));
    $('esikler').append(kart);
  }
  hesaplariGoster();
}).catch(() => {
  tabloDurum = 'YÖK tablosu yüklenemedi.';
  hesaplariGoster();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {
  $('genel-durum').textContent = 'Çevrimdışı önbellek etkinleştirilemedi.';
});

function finalFormu() {
  const veri = durum.dersNotu;
  function alan(ad, nesne, key, metin = false) {
    const input = girdi(nesne[key], metin ? {} : {inputMode: 'decimal'});
    input.addEventListener('input', () => {
      nesne[key] = input.value;
      finalSonucu();
      sakla();
    });
    return etiket(ad, input);
  }
  const ders = secim([['-1', 'Serbest ad'], ...durum.dersler.map((d, i) =>
    [String(i), [d.kod, d.ad, d.donem + '. dönem'].filter(Boolean).join(' · ')])], veri.ders);
  const ad = alan('Ders adı', veri, 'ad', true);
  ad.hidden = veri.ders !== '-1';
  ders.addEventListener('change', () => {
    veri.ders = ders.value;
    ad.hidden = veri.ders !== '-1';
    finalSonucu();
    sakla();
  });
  $('final-ders').replaceChildren(etiket('Derslerim', ders), ad);
  $('final-bilesenler').replaceChildren(...veri.bilesenler.map((b, i) => {
    const satir = oge('div');
    satir.className = 'alanlar';
    satir.append(alan('Bileşen ' + (i + 1), b, 'ad', true), alan('Ağırlık (%)', b, 'agirlik'),
      alan('Puan', b, 'puan'), dugme('Sil', () => {
        veri.bilesenler.splice(i, 1);
        finalFormu();
        sakla();
        $('bilesen-ekle').focus();
      }));
    satir.setAttribute('role', 'group');
    satir.setAttribute('aria-label', (i + 1) + '. bileşen');
    satir.lastChild.setAttribute('aria-label', (i + 1) + '. bileşeni sil');
    return satir;
  }));
  $('bilesen-ekle').onclick = () => {
    veri.bilesenler.push({ad: '', agirlik: '', puan: ''});
    finalFormu();
    sakla();
    $('final-bilesenler').lastChild.querySelector('input').focus();
  };
  $('final-sinav').replaceChildren(alan('Final ağırlığı (%)', veri, 'agirlik'),
    alan('Final puanı', veri, 'final'), alan('Bütünleme puanı', veri, 'but'));
  const yontem = secim([['yakin', 'En yakın tam sayı'], ['yukari', 'Yukarı'], ['kes', 'Kesme']], veri.yuvarlama);
  yontem.onchange = () => {
    veri.yuvarlama = yontem.value;
    finalSonucu();
    sakla();
  };
  $('final-kural').replaceChildren(alan('Final / bütünleme barajı', veri, 'baraj'),
    alan('Geçme alt sınırı', veri, 'gecme'), etiket('Yuvarlama', yontem));
  $('final-esik').replaceChildren(...Object.keys(veri.esikler).filter(h => h !== 'FF')
    .map(h => alan(h + ' alt sınırı', veri.esikler, h)));
  $('final-sinif').replaceChildren(alan('Sınıf ortalaması', veri, 'ortalama'), alan('Standart sapma', veri, 'sapma'));
  finalSonucu();
}

function finalTablosu(baslik, sutunlar, satirlar) {
  const tablo = oge('table');
  tablo.createCaption().textContent = baslik;
  const ust = tablo.createTHead().insertRow();
  for (const ad of sutunlar) ust.append(oge('th', ad));
  const govde = tablo.createTBody();
  for (const [ad, ...hucreler] of satirlar) {
    const satir = govde.insertRow();
    const bas = oge('th', ad);
    bas.scope = 'row';
    satir.append(bas, ...hucreler.map(x => oge('td', x)));
  }
  return tablo;
}

function finalSonucu() {
  const veri = durum.dersNotu;
  const ders = durum.dersler[veri.ders];
  const r = dersNotuHesapla(veri, durum.plan.kosullu);
  $('final-kosullu').textContent = 'Müfredat ayarına göre DD ve DC ' +
    (durum.plan.kosullu ? 'geçme sınırı sağlanırsa geçer sayılır.' :
      'koşullu sayılır: AGNO şartı (çoğu üniversitede 2,00) sağlanırsa geçer. Şartı sağlıyorsan Müfredat sekmesinde koşullu geçişi aç.');
  const sayi = x => x == null ? '—' : x.toLocaleString('tr-TR', {maximumFractionDigits: 2});
  const gereken = x => x == null ? 'Mümkün değil' : String(x);
  const sinav = String(veri.but ?? '').trim() ? 'Bütünleme' : 'Final';
  const sonuc = r.sonuc;
  for (const id of ['final-kart', 'final-hedef', 'final-tablo', 'final-islem', 'final-mesaj', 'final-t']) {
    $(id).replaceChildren();
  }
  $('final-etiket').hidden = true;
  $('final-metin').value = '';
  const kosulluAyri = r.kosulluGecis != null && r.kosulluGecis !== r.gecis;
  $('final-durum').textContent = r.hata || (r.eksik ? 'Hedefler için eksik dönem içi puanları gir.' :
    r.kosulluGecis == null ? 'Bu puanlarla geçmek mümkün değil.' :
    kosulluAyri ? 'Koşullu geçme (DD/DC, AGNO şartına bağlı) için en az ' + r.kosulluGecis +
      ', kesin geçmek için en az ' + gereken(r.gecis) + ' gerekir.' :
    'Geçmek için gereken en düşük tam sayı sınav puanı ' + r.gecis + '.');
  if (r.hata) return;
  function kart(ad, deger) {
    const kutu = oge('div');
    kutu.append(oge('dt', ad), oge('dd', deger));
    $('final-kart').append(kutu);
  }
  kart('Girilenlerin ortalaması', sayi(r.mevcut));
  if (r.eksik) return;
  if (kosulluAyri) kart(sinav + ' hedefi (koşullu geçme)', gereken(r.kosulluGecis));
  kart(sinav + ' hedefi (kesin geçme)', gereken(r.gecis));
  kart('CC için en az', gereken(r.hedefler.find(x => x.harf === 'CC').gereken));
  const not = sonuc ? sonuc.not + ' · ' + sonuc.harf +
    (sonuc.gecti ? ' (geçti)' : sonuc.kosulda ? ' (koşullu: AGNO şartına bağlı)' : ' (kaldı)') : '—';
  kart('Başarı notu', not);
  if (sonuc) $('final-durum').textContent += ' Başarı notu ' + not + '.';
  $('final-hedef').append(finalTablosu('En düşük tam sayı sınav puanları', ['Hedef', '4’lük karşılık', sinav],
    [...(kosulluAyri ? [['Koşullu geçmek (DD/DC)', '—', gereken(r.kosulluGecis)]] : []),
      ['Kesin geçmek', '—', gereken(r.gecis)], ...r.hedefler.filter(x => x.harf !== 'FF').map(x =>
      [x.harf + ' ve üzeri', goster(durum.skala[x.harf]), gereken(x.gereken)])]));
  $('final-tablo').append(finalTablosu('Mutlak değerlendirme', [sinav, 'Başarı', 'Harf', 'Durum'],
    r.senaryolar.map(x => [x.puan, x.not, x.harf, !x.uygun ? 'Baraj altı' : x.gecti ? 'Geçti' : x.kosulda ? 'Koşullu' : 'Kaldı'])));
  $('final-t').textContent = !sonuc ? 'Önce sınav puanını gir.' : r.t == null ?
    'Sınıf ortalamasını ve sıfırdan büyük standart sapmayı gir.' : 'Temsilî T-skoru ' + sayi(r.t);
  const ozet = [ders?.ad || veri.ad || 'Ders', $('final-durum').textContent,
    ...r.hedefler.filter(x => x.harf !== 'FF').map(x => x.harf + ' için ' + gereken(x.gereken))].join('\n');
  const kopyalaDugmesi = dugme('Özeti kopyala', () =>
    kopyala(ozet, 'final-metin', 'final-etiket', 'final-mesaj', 'Özet kopyalandı.', () => kopyalaDugmesi.isConnected));
  $('final-islem').append(kopyalaDugmesi);
  const senaryo = tekrarSenaryosu(durum, veri.ders, sonuc?.harf);
  if (senaryo) {
    $('final-islem').append(dugme('Yeni tekrar senaryosuna ekle', () => {
      durum.senaryolar.push(senaryo);
      senaryolariGoster();
      guncelle();
      sekmeAc($('sekme-hedef'));
      $('senaryolar').lastElementChild.querySelector('select').focus();
    }));
  }
}
