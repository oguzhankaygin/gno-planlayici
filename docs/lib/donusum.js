import {yuzdeye} from './not.js';

export const TABLO_URL = new URL('../data/yok-4-100.json', import.meta.url);
export const YOK_KAYNAK = 'https://atauni.edu.tr/ogrenci-isleri-daire-baskanligi/wp-content/uploads/sites/18/2025/10/YOK_Cevirim-Tablosu_4-LUKTEN-100-LUGE.pdf';

export function yuzlukKarsilik(tablo, not, yuvarlama = 'yuvarla') {
  const yuzde = yuzdeye(not, 400, yuvarlama);
  if (yuzde == null) return null;
  const deger = tablo[(yuzde / 100).toFixed(2)];
  return deger == null ? null : Math.round(deger * 100);
}

export function gerekenDortluk(tablo, esik) {
  const yuzde = yuzdeye(esik);
  if (yuzde == null) return null;
  for (let not = 100; not <= 400; not++) {
    if (yuzlukKarsilik(tablo, not / 100) >= yuzde) return not;
  }
  return null;
}
