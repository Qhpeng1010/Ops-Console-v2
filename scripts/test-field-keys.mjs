import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeFieldLabel, stableFieldKey } from './lib/field-keys.mjs';

test('stable field keys are readable for ASCII labels', () => {
  assert.equal(normalizeFieldLabel('Customer Name'), 'customername');
  assert.equal(stableFieldKey('Customer Name'), 'customername');
  assert.equal(stableFieldKey('order_no'), 'orderNo');
});

test('stable field keys do not depend on position for custom labels', () => {
  const first = stableFieldKey('宠物品牌');
  const second = stableFieldKey('宠物品牌');
  assert.equal(first, second);
  assert.match(first, /^custom_[0-9a-f]{8}$/u);
  assert.notEqual(first, stableFieldKey('库存地区'));
  assert(!/^field\d+$/u.test(first));
});
