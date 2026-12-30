import test from 'node:test';
import assert from 'node:assert/strict';
import { validPhone, normalizePhone, validRegistration, validItems, normalizeItems } from '../server/validators.js';
import { hashPassword, checkPassword } from '../server/auth.js';

test('ТК-01 телефон: допускает формат с пробелами и скобками', () => {
  assert.equal(validPhone('+7 (999) 123-45-67'), true);
  assert.equal(validPhone('79991234567'), true);
});
test('ТК-02 телефон: отклоняет короткий номер', () => assert.equal(validPhone('12345'), false));
test('ТК-03 телефон: отклоняет буквы', () => assert.equal(validPhone('abc1234567890xyz'), false));
test('ТК-04 телефон: хранится только цифрами', () => assert.equal(normalizePhone('+7 (999) 123-45-67'), '79991234567'));

test('ТК-05 регистрация: корректные данные', () =>
  assert.equal(validRegistration({ name: 'Иван', phone: '79991234567', password: '1234' }), true));
test('ТК-06 регистрация: пароль короче 4 символов', () =>
  assert.equal(validRegistration({ name: 'Иван', phone: '79991234567', password: '123' }), false));
test('ТК-07 регистрация: имя из одних пробелов', () =>
  assert.equal(validRegistration({ name: '   ', phone: '79991234567', password: '1234' }), false));
test('ТК-08 регистрация: пустое тело запроса', () => assert.equal(validRegistration(undefined), false));

test('ТК-09 корзина: корректные позиции', () => assert.equal(validItems([{ name: 'A', quantity: 2 }]), true));
test('ТК-10 корзина: пустая', () => assert.equal(validItems([]), false));
test('ТК-11 корзина: нулевое и дробное количество', () => {
  assert.equal(validItems([{ name: 'A', quantity: 0 }]), false);
  assert.equal(validItems([{ name: 'A', quantity: 1.5 }]), false);
});
test('ТК-12 корзина: нереальное количество', () => assert.equal(validItems([{ name: 'A', quantity: 10000000 }]), false));
test('ТК-13 корзина: одинаковые товары объединяются', () =>
  assert.deepEqual(normalizeItems([{ name: 'A', quantity: 1 }, { name: 'A', quantity: 2 }]), [{ name: 'A', quantity: 3 }]));

test('ТК-14 пароль: верный проходит, неверный нет', () => {
  const hash = hashPassword('secret1');
  assert.equal(checkPassword('secret1', hash), true);
  assert.equal(checkPassword('secret2', hash), false);
});
test('ТК-15 пароль: хеш не содержит пароль и отличается при каждом вызове', () => {
  const [a, b] = [hashPassword('secret1'), hashPassword('secret1')];
  assert.notEqual(a, b);
  assert.ok(!a.includes('secret1'));
});

test('Варианты российского номера с 7, 8 и плюсом дают один логин',()=>{
  for(const raw of ['+79990000000','79990000000','+89990000000','89990000000','8 (999) 000-00-00']){
    assert.ok(validPhone(raw));
    assert.equal(normalizePhone(raw),'79990000000');
  }
  assert.equal(normalizePhone('+380501234567'),'380501234567');
});
