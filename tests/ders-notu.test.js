import test from 'node:test';
import assert from 'node:assert/strict';
import {dersNotuBaslangic, dersNotuHesapla, kayitliDersNotu, tSkoru} from '../docs/lib/ders-notu.js';

function hesapla(puan, ayar = {}, kosullu = true) {
  const veri = dersNotuBaslangic();
  veri.bilesenler[0].puan = puan;
  return dersNotuHesapla({...veri, ...ayar}, kosullu);
}

test('ağırlık, puan ve sıralı harf aralıkları doğrulanır', () => {
  for (const agirlik of [59, 61, 0, '']) assert.ok(hesapla(45, {agirlik}).hata);
  for (const puan of [-1, 101, 'a']) assert.ok(hesapla(puan).hata);
  assert.ok(hesapla(45, {esikler: {AA: 80, BA: 85, FF: 0}}).hata);
});

test('vize 45 için geçme ve CC hedefleri', () => {
  const r = hesapla(45);
  assert.equal(r.mevcut, 45);
  assert.equal(r.gecis, 53);
  assert.equal(r.hedefler.find(x => x.harf === 'CC').gereken, 70);
});

test('çok bileşenli hesapta eksikler sıfır sayılmaz', () => {
  const bilesenler = [{agirlik: '12,5', puan: 80}, {agirlik: 27.5, puan: ''}];
  const eksik = hesapla(0, {bilesenler});
  assert.equal(eksik.mevcut, 80);
  assert.equal(eksik.eksik, true);
  bilesenler[1].puan = 20;
  assert.equal(hesapla(0, {bilesenler}).gecis, 57);
});

test('baraj, imkânsız hedef ve sıfırla geçme', () => {
  assert.equal(hesapla(100).gecis, 50);
  assert.equal(hesapla(100, {final: 49}).sonuc.harf, 'FF');
  assert.equal(hesapla(0, {gecme: 61}).gecis, null);
  assert.equal(hesapla(100, {gecme: 40, baraj: 0, esikler: {...dersNotuBaslangic().esikler, DD: 40, FD: 30}}).gecis, 0);
});

test('49,5 sınırında hedef ile gerçek sonuç aynı kurala uyar', () => {
  for (const [yuvarlama, gecis, not] of [['yakin', 50, 50], ['kes', 51, 49], ['yukari', 50, 50]]) {
    const r = hesapla(48.75, {final: 50, baraj: 0, yuvarlama});
    if (yuvarlama === 'yukari') assert.equal(hesapla(48, {yuvarlama}).gecis, 50);
    assert.equal(r.sonuc.ham, 49.5);
    assert.equal(r.sonuc.not, not);
    assert.equal(r.gecis, gecis);
  }
});

test('bütünleme sıfır olsa da finalin yerini alır', () => {
  assert.equal(hesapla(75, {final: 100, but: 0}).mevcut, 30);
  assert.equal(hesapla(75, {final: 0, but: 100}).sonuc.harf, 'AA');
});

test('senaryolar 0–100 aralığını kapsar ve harf eşiklerini kullanır', () => {
  const r = hesapla(75);
  assert.deepEqual(r.senaryolar.map(x => x.puan), Array.from({length: 21}, (_, i) => i * 5));
  assert.equal(r.senaryolar[19].harf, 'BA');
  assert.equal(r.senaryolar[20].harf, 'AA');
  const esikler = {...dersNotuBaslangic().esikler, AA: 91};
  assert.equal(hesapla(75, {esikler, final: 100}).sonuc.harf, 'BA');
});

test('T-skoru ham notu kullanır ve sıfır sapmada hesaplanmaz', () => {
  assert.equal(tSkoru(70, 60, 5), 70);
  assert.equal(tSkoru(70, 60, 0), null);
  assert.equal(hesapla(48.75, {final: 50, ortalama: 50, sapma: 10}).t, 49.5);
});

test('DD ve DC için sonuç, senaryolar ve geçiş hedefi aynı ayarı izler', () => {
  for (const kosullu of [true, false]) {
    for (const final of [50, 60]) {
      const r = hesapla(50, {final}, kosullu);
      assert.equal(r.sonuc.gecti, kosullu);
      assert.equal(r.senaryolar[final / 5].gecti, kosullu);
      assert.equal(r.gecis, kosullu ? 50 : 66);
    }
  }
  for (const final of [0, 70]) {
    const r = hesapla(0, {final, gecme: 0, baraj: 0});
    assert.equal(r.sonuc.gecti, false);
    assert.equal(r.gecis, 83);
  }
});

test('bozuk kayıt, geçersiz seçim ve sonlu olmayan puanlar', () => {
  for (const veri of [null, {}, {...dersNotuBaslangic(), yuvarlama: 'toString'},
    {...dersNotuBaslangic(), esikler: {FF: 0}}, {...dersNotuBaslangic(), bilesenler: [null]}]) {
    assert.ok(dersNotuHesapla(veri).hata);
    assert.deepEqual(kayitliDersNotu(veri, []), dersNotuBaslangic());
  }
  assert.equal(kayitliDersNotu({...dersNotuBaslangic(), ders: '0'}, []).ders, '-1');
  for (const puan of [NaN, Infinity, -Infinity, null, '']) assert.equal(tSkoru(puan, 50, 10), null);
  assert.equal(hesapla('48,75', {final: '50,00'}).sonuc.not, 50);
});

test('ondalıklı baraj ile tam sayı hedefi birbirinden ayrılır', () => {
  const r = hesapla(100, {baraj: '49,25', final: '49,25'});
  assert.equal(r.gecis, 50);
  assert.equal(r.sonuc.gecti, true);
  assert.equal(hesapla(100, {baraj: '49,25', final: '49,24'}).sonuc.gecti, false);
});

test('koşullu geçiş kapalıyken DD/DC kaldı değil koşullu sayılır', () => {
  const veri = {...dersNotuBaslangic(), bilesenler: [{ad: 'Vize', agirlik: 40, puan: 45}], final: 54};
  const r = dersNotuHesapla(veri, false);
  assert.equal(r.sonuc.harf, 'DD');
  assert.equal(r.sonuc.gecti, false);
  assert.equal(r.sonuc.kosulda, true);
  assert.equal(r.kosulluGecis, 53);
  assert.equal(r.gecis, 70);
  const acik = dersNotuHesapla(veri, true);
  assert.equal(acik.sonuc.gecti, true);
  assert.equal(acik.sonuc.kosulda, false);
  assert.equal(acik.kosulluGecis, acik.gecis);
});
