const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadShowroomCatalog } = require('../../build/qa/lib/showroom-catalog.js');
const { ApiError } = require('../../build/qa/lib/api.js');
const { getProductModelUrl } = require('../../build/qa/components/3d/model-url.js');

const robotSlug = 'robot-hut-bui-ecovacs-deebot-t30-pro-omni';
const productId = '4da22000-3192-4b11-ada8-0d67f5722247';
const robot = { id: productId, name: 'Catalog robot', slug: robotSlug, price: 120, stock: 2, images: ['https://images.test/robot.webp'] };

test('the showroom keeps published catalog identity and drops non-display data', async () => {
  const calls = [];
  const result = await loadShowroomCatalog(async (slug) => {
    calls.push(slug);
    if (slug !== robotSlug) throw new ApiError(404, 'Product missing');
    return { ...robot, internalTestProperty: 'never sent to browser', variants: [{ price: 110, stock: 0, flashPrice: 100 }] };
  });
  assert.equal(calls.length, 6);
  assert.equal(result.unavailable, false);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].id, productId);
  assert.equal(result.products[0].slug, robotSlug);
  assert.equal(result.products[0].preview, 'vacuum');
  assert.deepEqual(result.products[0].variants, [{ price: 110, stock: 0, flashPrice: 100 }]);
  assert.equal('internalTestProperty' in result.products[0], false);
});

test('catalog failures keep available products and invalid identities are not purchasable', async () => {
  const partial = await loadShowroomCatalog(async (slug) => {
    if (slug === robotSlug) return robot;
    throw new ApiError(503, 'Unavailable');
  });
  assert.equal(partial.unavailable, true);
  assert.equal(partial.products.length, 1);

  const invalid = await loadShowroomCatalog(async (slug) => ({ ...robot, slug, id: 'fake-showroom-robot' }));
  assert.deepEqual(invalid, { unavailable: true, products: [] });
});

test('PDP accepts local or HTTPS glTF assets and rejects invalid URLs', () => {
  for (const value of ['/models/robot.glb', 'https://assets.test/models/washer.gltf?version=3']) {
    assert.equal(getProductModelUrl(value), value);
  }
  for (const value of [undefined, '', '//assets.test/remote.glb', 'http://assets.test/model.glb', 'javascript:play.glb', 'https://user:pass@assets.test/model.glb', '/models/photo.jpg', '/\\assets.test/model.glb']) {
    assert.equal(getProductModelUrl(value), undefined);
  }
});
