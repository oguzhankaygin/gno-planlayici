import test from 'node:test';
import assert from 'node:assert/strict';
import {dersNotuBaslangic} from '../docs/lib/ders-notu.js';

// Uygulamanın olay işleyicilerini tarayıcı bağımlılığı olmadan çalıştır.
class Alan {
  children = [];
  dataset = {};
  value = '';
  constructor(tur) { this.tur = tur; }
  append(...liste) { this.children.push(...liste); }
  replaceChildren(...liste) { this.children = liste; }
  get lastChild() { return this.children.at(-1); }
  get lastElementChild() { return this.lastChild; }
  add(x) { this.append(x); }
  addEventListener(ad, fn) { this[ad] = fn; }
  setAttribute(ad, x) { this[ad] = x; }
  focus() {}
  reset() {}
  select() {}
  insertRow() { this.append(new Alan('tr')); return this.lastChild; }
  insertCell() { return this.insertRow(); }
  createTHead() { return this.insertRow(); }
  createTBody() { return this.insertRow(); }
  createCaption() { return this.insertRow(); }
  querySelectorAll(secici) {
    return this.children.flatMap(x => {
      const uygun = x.tur === secici || (secici === '[role="status"]' && x.role === 'status') ||
        (secici === 'select[data-ders]' && x.dataset.ders != null);
      return [...(uygun ? [x] : []), ...x.querySelectorAll(secici)];
    });
  }
  querySelector(s) { return this.querySelectorAll(s)[0]; }
}

test('kayıtlı ders → tekrar senaryosu → düzeltme → silme', async () => {
  const dersler = [{ad: '<img>', kredi: '3', donem: 1, harf: 'FF'}];
  const dersNotu = dersNotuBaslangic();
  dersNotu.bilesenler[0].puan = '50';
  dersNotu.final = '50';
  let kayit = {dersler, dersNotu, plan: {kosullu: true}};
  const alanlar = new Map();
  function alan(id) {
    if (!alanlar.has(id)) alanlar.set(id, new Alan(id));
    return alanlar.get(id);
  }
  globalThis.document = {getElementById: alan, createElement: t => new Alan(t),
    documentElement: new Alan(), querySelectorAll: () => []};
  globalThis.window = {addEventListener() {}, confirm: () => true};
  globalThis.Option = Alan;
  globalThis.fetch = async () => ({ok: false});
  globalThis.localStorage = {getItem: () => JSON.stringify(kayit),
    setItem: (_, veri) => { kayit = JSON.parse(veri); }, removeItem: () => { kayit = null; }};
  let reddet;
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {
    clipboard: {writeText: () => new Promise((_, ret) => { reddet = ret; })}
  }});
  await import('../docs/app.js');
  const sec = alan('final-ders').querySelector('select');
  sec.value = '0';
  sec.change();
  assert.match(alan('final-durum').textContent, /Başarı notu 50 · DD \(geçti\)/);
  assert.equal(alan('final-bilesenler').lastChild.role, 'group');
  const [kopyala, ekle] = alan('final-islem').children;
  ekle.click();
  assert.deepEqual(kayit.dersler, dersler);
  assert.deepEqual(kayit.senaryolar, [{tekrarlar: [{ders: 0, harf: 'DD'}]}]);
  assert.equal(alan('agno').textContent, '0,00');
  assert.match(alan('senaryolar').querySelector('[role="status"]').textContent, /AGNO 1,00/);
  const ad = alan('ders-tablosu').querySelector('input');
  for (const [deger, beklenen] of [['', '-1'], ['Matematik', '0']]) {
    ad.value = deger;
    ad.input();
    assert.equal(alan('senaryolar').querySelector('select').value, beklenen);
  }
  const bekle = kopyala.click();
  alan('ders-tablosu').querySelector('button').click();
  assert.deepEqual(kayit.dersNotu, dersNotuBaslangic());
  alan('sil').click();
  reddet();
  await bekle;
  assert.equal(kayit, null);
  assert.equal(alan('final-metin').value, '');
  assert.equal(alan('final-etiket').hidden, true);
});
