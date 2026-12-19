import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const docs = new URL('../docs/', import.meta.url);
const oku = dosya => readFileSync(new URL(dosya, docs));

test('servis çalışanı dağıtılan tüm dosyaları alt yoluyla önbelleğe alır', () => {
  const dinleyiciler = {};
  let onbellek;
  const sandbox = {
    self: {addEventListener: (ad, fn) => { dinleyiciler[ad] = fn; }, skipWaiting() {}},
    caches: {open: async () => ({addAll(dosyalar) { onbellek = [...dosyalar]; }})}
  };
  vm.runInNewContext(oku('sw.js').toString(), sandbox);
  let bekle;
  dinleyiciler.install({waitUntil: islem => { bekle = islem; }});
  return bekle.then(() => {
    const dosyalar = readdirSync(docs, {recursive: true, withFileTypes: true})
      .filter(d => d.isFile()).map(d => './' + relative(fileURLToPath(docs), join(d.parentPath, d.name)));
    assert.deepEqual(onbellek.sort(), ['./', ...dosyalar].sort());
  });
});

test('manifest alt dizine taşınabilir ve doğru boyutta özgün ikonlar içerir', () => {
  const manifest = JSON.parse(oku('manifest.webmanifest'));
  assert.equal(manifest.lang, 'tr');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.icons.length, 3);
  for (const ikon of manifest.icons) {
    const gorsel = oku(ikon.src);
    if (ikon.type === 'image/png') {
      assert.equal(gorsel.subarray(1, 4).toString(), 'PNG');
      assert.equal(`${gorsel.readUInt32BE(16)}x${gorsel.readUInt32BE(20)}`, ikon.sizes);
    } else assert.match(gorsel.toString(), /<svg/);
  }
});

test('alt dizinde çevrimdışı sayfa, modül ve tablo önbellekten döner', async () => {
  const scope = 'https://example.test/gno-planlayici/';
  const kayitlar = new Map([
    [scope, oku('index.html')],
    [scope + 'lib/mufredat.js', oku('lib/mufredat.js')],
    [scope + 'lib/ders-notu.js', oku('lib/ders-notu.js')],
    [scope + 'lib/donusum.js', oku('lib/donusum.js')],
    [scope + 'data/yok-4-100.json', oku('data/yok-4-100.json')]
  ]);
  const dinleyiciler = {};
  vm.runInNewContext(oku('sw.js').toString(), {
    self: {registration: {scope}, addEventListener: (ad, fn) => { dinleyiciler[ad] = fn; }},
    caches: {open: async () => ({match: ({url}) => kayitlar.get(url)})},
    fetch: async () => { throw new Error('Çevrimdışı'); }
  });
  for (const [url, beklenen] of kayitlar) {
    let gelen;
    dinleyiciler.fetch({request: {method: 'GET', url}, respondWith: islem => { gelen = islem; }});
    assert.equal(await gelen, beklenen);
  }
});
