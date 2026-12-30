import test from 'node:test';
import assert from 'node:assert/strict';
import {validAddress,receipt} from '../server/mail.js';

test('Один адрес для отправки подтверждения',()=>{
  assert.equal(validAddress('buyer+demo@example.org'),true);
  for(const s of ['test',null,'a@b.c','a@b.ru,b@b.ru','a@example.org\r\nBcc: other@example.org']){
    assert.equal(validAddress(s),false);
  }
});
test('Заказ без адреса не инициирует отправку письма',async()=>{
  assert.equal(await receipt(null,1,100,[]),'off');
});
