import {dersGecerli, yuzdeye} from './not.js';

export const dersNotuBaslangic = () => ({
  ders: '-1', ad: '', bilesenler: [{ad: 'Vize', agirlik: 40, puan: ''}],
  agirlik: 60, final: '', but: '', baraj: 50, gecme: 50, yuvarlama: 'yakin',
  esikler: {AA: 90, BA: 85, BB: 80, CB: 70, CC: 60, DC: 55, DD: 50, FD: 40, FF: 0},
  ortalama: '', sapma: ''
});

const bos = x => x == null || String(x).trim() === '';
const yuvarla = {yakin: Math.round, yukari: Math.ceil, kes: Math.floor};

export function tSkoru(not, ortalama, sapma) {
  if (!Number.isFinite(not) || not < 0 || not > 100) return null;
  const ort = yuzdeye(ortalama);
  const ss = yuzdeye(sapma);
  return ort == null || !ss ? null : 50 + 10 * (not * 100 - ort) / ss;
}

const harfler = Object.keys(dersNotuBaslangic().esikler);

function yapiGecerli(veri) {
  return Object.hasOwn(yuvarla, veri?.yuvarlama) && Array.isArray(veri.bilesenler) &&
    veri.bilesenler.every(b => b && typeof b === 'object') &&
    harfler.every(h => Object.hasOwn(veri.esikler ?? {}, h));
}

export function kayitliDersNotu(veri, dersler) {
  if (!yapiGecerli(veri)) return dersNotuBaslangic();
  const i = Number(veri.ders);
  return {...veri, ders: String(i) === veri.ders && Number.isInteger(i) && dersler[i] ? veri.ders : '-1'};
}

export function tekrarSenaryosu({dersler, skala}, secim, harf) {
  const ders = Number(secim);
  if (!Number.isInteger(ders) || String(ders) !== secim || !dersGecerli(dersler[ders], skala) ||
      !harfler.includes(harf) || skala[harf] == null) return null;
  return {tekrarlar: [{ders, harf}]};
}

export function dersNotuHesapla(veri, kosullu = false) {
  if (!yapiGecerli(veri)) return {hata: 'Ders notu ayarlarını kontrol et.'};
  const {bilesenler, esikler, yuvarlama} = veri;
  const agirlik = yuzdeye(veri.agirlik);
  const baraj = yuzdeye(veri.baraj);
  const gecme = yuzdeye(veri.gecme);
  const sinirlar = harfler.map(h => yuzdeye(esikler[h]));
  if (sinirlar.at(-1) !== 0 || sinirlar.some((x, i) => x == null || (i && x >= sinirlar[i - 1]))) {
    return {hata: 'Harf alt sınırları büyükten küçüğe sıralanmalı ve FF sıfır olmalı.'};
  }
  if (!agirlik || bilesenler.some(b => yuzdeye(b.agirlik) == null) ||
      bilesenler.reduce((toplam, b) => toplam + yuzdeye(b.agirlik), agirlik) !== 10000) {
    return {hata: 'Ağırlıkların toplamı %100, final ağırlığı sıfırdan büyük olmalı.'};
  }
  if (baraj == null || gecme == null || [veri.final, veri.but, ...bilesenler.map(b => b.puan)]
    .some(x => !bos(x) && yuzdeye(x) == null)) {
    return {hata: 'Puan ve barajları 0–100 arasında, en fazla iki ondalıkla gir.'};
  }

  // Yüzdelik tam sayılarla biriktirerek yuvarlama sınırında kayan nokta hatasını önle.
  let toplam = 0;
  let girilen = 0;
  for (const b of bilesenler) {
    if (bos(b.puan)) continue;
    const pay = yuzdeye(b.agirlik);
    toplam += pay * yuzdeye(b.puan);
    girilen += pay;
  }
  const sinav = yuzdeye(bos(veri.but) ? veri.final : veri.but);
  const pay = girilen + (sinav == null ? 0 : agirlik);
  const mevcut = pay ? (toplam + agirlik * sinav) / (100 * pay) : null;
  if (girilen + agirlik !== 10000) return {mevcut, eksik: true};

  function degerlendir(puan) {
    const ham = (toplam + agirlik * puan) / 1000000;
    const not = yuvarla[yuvarlama](ham);
    const uygun = puan >= baraj;
    const harf = uygun ? harfler[sinirlar.findIndex(x => not * 100 >= x)] : 'FF';
    const sinirda = uygun && not * 100 >= gecme && !['FF', 'FD'].includes(harf);
    const kosulHarfi = ['DD', 'DC'].includes(harf);
    const gecti = sinirda && (kosullu || !kosulHarfi);
    // Koşullu geçiş kapalıyken DD/DC "kaldı" değil, AGNO şartına bağlı "koşullu" sayılır.
    const kosulda = sinirda && !kosullu && kosulHarfi;
    return {puan: puan / 100, ham, not, harf, uygun, gecti, kosulda};
  }
  const tumu = Array.from({length: 101}, (_, i) => degerlendir(i * 100));
  function gereken(esik) {
    const ilk = tumu.find(x => x.uygun && x.not * 100 >= esik);
    return ilk?.puan ?? null;
  }
  const sonuc = sinav == null ? null : degerlendir(sinav);
  return {
    mevcut, sonuc, gecis: tumu.find(x => x.gecti)?.puan ?? null,
    kosulluGecis: tumu.find(x => x.gecti || x.kosulda)?.puan ?? null,
    hedefler: harfler.map((harf, i) => ({harf, gereken: gereken(sinirlar[i])})),
    senaryolar: tumu.filter(x => x.puan % 5 === 0),
    t: sonuc ? tSkoru(sonuc.ham, veri.ortalama, veri.sapma) : null
  };
}
