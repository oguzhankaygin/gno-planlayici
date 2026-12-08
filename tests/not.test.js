import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {hedefHesapla, ortalamalar, yuzdeye} from '../docs/lib/not.js';
import {gerekenDortluk, TABLO_URL, yuzlukKarsilik} from '../docs/lib/donusum.js';

const tablo = JSON.parse(readFileSync(TABLO_URL));
const ders = (ad, kredi, harf, donem = 1, tekrar = false, kod) => ({ad, kredi, harf, donem, tekrar, kod});

test('kredili AGNO, dönem YNO, tekrar ve puansız notlar', () => {
  const dersler = [
    ders('Matematik I', 3, 'DD', 1, false, 'MAT101'),
    ders('Fizik', 4, 'BB'),
    ders('Staj', 8, 'S/U', 2),
    ders('Türk Dili', 2, 'Muaf', 2),
    ders('Matematik', 3, 'BA', 2, true, 'mat101')
  ];
  assert.deepEqual(ortalamalar(dersler), {
    agno: 321, kredi: 700, puan: 225000,
    yno: [{donem: 1, kredi: 700, ortalama: 214}, {donem: 2, kredi: 300, ortalama: 350}]
  });
  dersler.push(ders('Matematik', 3, 'FF', 3, true, 'MAT101'));
  assert.equal(ortalamalar(dersler).agno, 171);
  assert.equal(ortalamalar(dersler, {tekrar: 'enYuksek'}).agno, 321);
  assert.equal(ortalamalar(dersler, {tekrar: 'enYuksek', yuvarlama: 'kes'}).agno, 321);
});

test('kesirli kredi ve yarım yüzde noktasında tam sayı aritmetiği', () => {
  const dersler = [ders('İşletme', '0,1', 'BB'), ders('Hukuk', '0,2', 'AA')];
  assert.deepEqual(ortalamalar(dersler), {agno: 367, kredi: 30, puan: 11000, yno: [{donem: 1, kredi: 30, ortalama: 367}]});
  assert.equal(ortalamalar(dersler, {yuvarlama: 'kes'}).agno, 366);
  assert.equal(yuzdeye('2,675', 400, 'yuvarla'), 268);
  assert.equal(yuzdeye('2,675', 400, 'kes'), 267);
  const beraberlik = [ders('A', '0,1', 'A'), ders('B', '0,1', 'B')];
  assert.equal(ortalamalar(beraberlik, {skala: {A: 300, B: 301}}).agno, 301);
});

test('hedef gereken ortalamayı yukarı yuvarlar ve imkânsız hedefi bildirir', () => {
  const veri = ortalamalar([ders('A', 30, 'CC')]);
  assert.deepEqual(hedefHesapla(veri, 3, 10), {ulasabilir: false, gereken: 598, enFazla: 250});
  assert.deepEqual(hedefHesapla(veri, '2,50', 10), {ulasabilir: true, gereken: 398, enFazla: 250});
  assert.deepEqual(hedefHesapla(veri, '2,50', 10, 'kes'), {ulasabilir: true, gereken: 400, enFazla: 250});
  assert.equal(hedefHesapla(veri, 3, 0), null);
  assert.equal(hedefHesapla(veri, 3, 120).gereken, 325);
});

test('YÖK tablosundaki 301 satır tam sayı formülüyle eşleşir', () => {
  assert.equal(Object.keys(tablo).length, 301);
  for (let not = 100; not <= 400; not++) {
    assert.equal(tablo[(not / 100).toFixed(2)], Math.floor((70 * not + 2000) / 3) / 100);
  }
});

test('doğrudan ve ters YÖK eşikleri', () => {
  for (const [not, yuzluk] of [[2.29, 6010], [2.28, 5986], [2.5, 6500], [2.72, 7013], [2.71, 6990], [3, 7666], [1, 3000], [.99, null]]) {
    assert.equal(yuzlukKarsilik(tablo, not), yuzluk);
  }
  for (const [esik, gereken] of [[60, 229], [65, 250], [70, 272], [90, 358]]) {
    assert.equal(gerekenDortluk(tablo, esik), gereken);
  }
});
