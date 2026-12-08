export const VARSAYILAN_SKALA = Object.freeze({
  AA: 400, BA: 350, BB: 300, CB: 250, CC: 200, DC: 150,
  DD: 100, FD: 50, FF: 0, G: null, K: null, 'G/K': null,
  MUAF: null, S: null, U: null, 'S/U': null, YT: null, YZ: null, EX: null
});

export const harfAnahtari = deger => String(deger ?? '').trim().toLocaleLowerCase('tr').toLocaleUpperCase('tr');
export const dersKimligi = ders => (ders.kod?.trim() || ders.ad.trim()).toLocaleLowerCase('tr');
export const goster = yuzde => yuzde == null ? '—' : (yuzde / 100).toFixed(2).replace('.', ',');

export function yuzdeye(deger, ust = 10000, yontem) {
  const eslesme = /^(\d{1,5})(?:[.,](\d{1,12}))?$/.exec(String(deger ?? '').trim());
  if (!eslesme) return null;
  const [, tam, kesir = ''] = eslesme;
  const taban = Number(tam) * 100 + Number(kesir.slice(0, 2).padEnd(2, '0'));
  if (taban > ust || (taban === ust && /[1-9]/.test(kesir.slice(2)))) return null;
  if (!yontem && /[1-9]/.test(kesir.slice(2))) return null;
  return taban + Number(yontem === 'yuvarla' && Number(kesir[2]) >= 5);
}

export function dersGecerli(ders, skala = VARSAYILAN_SKALA) {
  return typeof ders?.ad === 'string' && Boolean(ders.ad.trim()) &&
    yuzdeye(ders.kredi) != null && Number.isInteger(Number(ders.donem)) &&
    Number(ders.donem) >= 1 && Number(ders.donem) <= 14 &&
    Object.hasOwn(skala, harfAnahtari(ders.harf));
}

const bol = (puan, kredi, yuvarlama) => kredi
  ? Math.floor((2 * puan + (yuvarlama === 'kes' ? 0 : kredi)) / (2 * kredi))
  : null;

export function ortalamalar(dersler, {skala = VARSAYILAN_SKALA, tekrar = 'son', yuvarlama = 'yuvarla'} = {}) {
  const donemler = new Map();
  const gruplar = new Map();
  const secilenler = [];
  const sirali = dersler.filter(ders => dersGecerli(ders, skala))
    .sort((a, b) => Number(a.donem) - Number(b.donem));

  for (const ders of sirali) {
    const not = skala[harfAnahtari(ders.harf)];
    const kredi = yuzdeye(ders.kredi);
    const donem = Number(ders.donem);
    const toplam = donemler.get(donem) ?? {kredi: 0, puan: 0};
    donemler.set(donem, toplam);
    if (not != null) {
      toplam.kredi += kredi;
      toplam.puan += kredi * not;
    }
    const kimlik = dersKimligi(ders);
    const onceki = ders.tekrar ? gruplar.get(kimlik) : undefined;
    const kayit = {not, kredi};
    if (onceki) {
      if (tekrar === 'son' || (not ?? -1) >= (onceki.not ?? -1)) Object.assign(onceki, kayit);
    } else {
      gruplar.set(kimlik, kayit);
      secilenler.push(kayit);
    }
  }

  let kredi = 0;
  let puan = 0;
  for (const kayit of secilenler) {
    if (kayit.not == null) continue;
    kredi += kayit.kredi;
    puan += kayit.kredi * kayit.not;
  }
  const yno = [...donemler].map(([donem, toplam]) => ({
    donem, kredi: toplam.kredi, ortalama: bol(toplam.puan, toplam.kredi, yuvarlama)
  }));
  return {agno: bol(puan, kredi, yuvarlama), kredi, puan, yno};
}

export function hedefHesapla({kredi, puan}, hedef, kalan, yuvarlama = 'yuvarla') {
  const istenen = yuzdeye(hedef, 400);
  const kalanKredi = yuzdeye(kalan, 9_999_999);
  if (istenen == null || !kalanKredi) return null;
  const toplam = kredi + kalanKredi;
  const enFazla = bol(puan + 400 * kalanKredi, toplam, yuvarlama);
  // Görünen AGNO için yarım yüzdelik puan yuvarlama payını hesaba kat.
  const altSinir = 2 * istenen - Number(yuvarlama !== 'kes');
  const gereken = Math.max(0, Math.ceil((altSinir * toplam - 2 * puan) / (2 * kalanKredi)));
  return {ulasabilir: gereken <= 400, gereken, enFazla};
}
