import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {TABLO_URL} from '../docs/lib/donusum.js';
import {gecisKontrolu} from '../docs/lib/gecis.js';

const tablo = JSON.parse(readFileSync(TABLO_URL));
const kontrol = girdi => gecisKontrolu({
  duzey: '4', donem: 3, hedefDonem: 3, sinif: 2, hedefSinif: 2,
  agno: '3,00', sistem: '4', bicim: 'orgun', hedefBicim: 'orgun',
  ogretim: 'birinci', hedefOgretim: 'birinci', tumDersler: true, ilkYirmi: true,
  ...girdi
}, tablo);
const madde = (sonuc, no) => sonuc.maddeler.find(madde => madde.no === no);

test('kurumlar arası yarıyıl yasağı, 60 eşiği ve MYP istisnası', () => {
  let [sonuc] = kontrol({donem: 2, hedefDonem: 2});
  assert.equal(madde(sonuc, '6/1').durum, 'ret');
  [sonuc] = kontrol({agno: '2,28'});
  assert.equal(sonuc.durum, 'ret');
  assert.equal(madde(sonuc, '11/2').durum, 'ret');
  [sonuc] = kontrol({agno: '2,28', puan: '325,12345', taban: '325,12345'});
  assert.equal(sonuc.durum, 'uygun');
  assert.equal(madde(sonuc, '11/3').durum, 'uygun');
});

test('Ek Madde 1 hazırlıkta ve GNO olmadan puana göre değerlendirilir', () => {
  const [, sonuc] = kontrol({hazirlik: true, hedefHazirlik: true, agno: '', puan: 310, taban: 300});
  assert.equal(sonuc.durum, 'uygun');
  assert.match(madde(sonuc, 'Ek Madde 1').gerekce, /Hazırlık/);
});

test('açık öğretimden örgüne geçiş 90 veya MYP şartıyla açılır', () => {
  const girdi = {bicim: 'uzaktan', hedefBicim: 'orgun', sistem: '100'};
  assert.equal(kontrol({...girdi, agno: 89})[0].durum, 'ret');
  assert.equal(kontrol({...girdi, agno: 90})[0].durum, 'uygun');
  assert.equal(kontrol({...girdi, agno: 89, puan: 300, taban: 300})[0].durum, 'uygun');
});

test('ikinci öğretim, alt sınıf ve yabancı dil koşulları', () => {
  const [sonuc] = kontrol({ogretim: 'ikinci', hedefOgretim: 'birinci', ilkOnUstSinif: false,
    hedefSinif: 1, yabanciDil: true});
  assert.equal(madde(sonuc, '6/3').durum, 'ret');
  assert.equal(madde(sonuc, '7/7').durum, 'ret');
  assert.equal(madde(sonuc, '6/6').durum, 'eksik');
  assert.equal(kontrol({ogretim: 'ikinci', hedefOgretim: 'birinci', ilkOnUstSinif: true, hedefSinif: 3})[0].durum, 'uygun');
});

test('kurum içi başvuruda eşdeğer taban ve yetenek sınavı ayrı değerlendirilir', () => {
  const girdi = {puan: 300, taban: 310, esdegerTaban: 290, yetenek: true, yetenekBasari: true};
  const sonuc = kontrol(girdi)[2];
  assert.equal(sonuc.durum, 'senato');
  assert.equal(madde(sonuc, '9/5').durum, 'uygun');
  assert.equal(kontrol({...girdi, yetenekBasari: false})[2].durum, 'ret');
  assert.equal(kontrol({...girdi, hedefDonem: 6})[2].durum, 'ret');
});

test('çift anadal başvuru zamanı, başarı sırası alternatifi ve başarısız dersler', () => {
  const girdi = {sistem: '100', agno: 70};
  assert.equal(madde(kontrol({...girdi, donem: 2})[3], '17/1').durum, 'ret');
  assert.equal(kontrol({...girdi, duzey: '2', donem: 2})[3].durum, 'uygun');
  assert.equal(kontrol({...girdi, ilkYirmi: false})[3].durum, 'eksik');
  assert.equal(kontrol({...girdi, ilkYirmi: false, puan: 330, capTaban: 310})[3].durum, 'uygun');
  assert.equal(kontrol({...girdi, tumDersler: false})[3].durum, 'ret');
  assert.equal(kontrol({...girdi, donem: 7, duzey: '5'})[3].durum, 'uygun');
  assert.equal(kontrol({...girdi, donem: 9, duzey: '6'})[3].durum, 'uygun');
});

test('yandal 65 eşiği, kredili ders ve yarıyıl şartı', () => {
  assert.equal(kontrol({sistem: '100', agno: '64,9'})[4].durum, 'ret');
  assert.equal(kontrol({sistem: '100', agno: 65})[4].durum, 'uygun');
  assert.equal(kontrol({krediliDersler: false})[4].durum, 'ret');
  assert.match(madde(kontrol({donem: 7})[4], '19/1').gerekce, /süresi geçti/);
});

test('kurumlar arası ilan takvimi için madde numarası program düzeyine göre verilir', () => {
  assert.ok(kontrol({duzey: '2'})[0].bilgi.some(({no}) => no === '11/5'));
  assert.ok(kontrol({duzey: '4'})[0].bilgi.some(({no}) => no === '11/6'));
});
