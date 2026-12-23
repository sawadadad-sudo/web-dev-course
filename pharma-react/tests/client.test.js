import test from 'node:test';
import assert from 'node:assert/strict';
import { validCard, validExpiry, validCvv, validEmail } from '../src/validators.js';

const NOW = new Date(2026, 11, 22); // 22.12.2026

test('ТК-16 карта: 16 цифр с пробелами', () => {
  assert.equal(validCard('1111 1111 1111 1111'), true);
  assert.equal(validCard('1111 1111'), false);
});
test('ТК-17 срок: будущая дата допустима', () => {
  assert.equal(validExpiry('12/26', NOW), true);
  assert.equal(validExpiry('01/30', NOW), true);
});
test('ТК-18 срок: истёкшая карта отклоняется', () => assert.equal(validExpiry('01/20', NOW), false));
test('ТК-19 срок: неверный формат и месяц', () => {
  assert.equal(validExpiry('1226', NOW), false);
  assert.equal(validExpiry('13/30', NOW), false);
});
test('ТК-20 CVV: ровно 3 цифры', () => {
  assert.equal(validCvv('123'), true);
  assert.equal(validCvv('12a'), false);
});
test('ТК-21 email: корректный и некорректный', () => {
  assert.equal(validEmail('a@b.ru'), true);
  assert.equal(validEmail('a@b'), false);
});
