import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const names = ['productHasPrice', 'cardUnitPrice', 'productInstallmentValue', 'cartCardInterest'];
const definitions = names.map(name => {
  const line = source.split('\n').find(part => part.startsWith(`function ${name}(`) || part.startsWith(`const ${name}=`));
  assert.ok(line, `Função de preço ausente: ${name}`);
  return line;
}).join('\n');
const pricing = vm.runInNewContext(`${definitions}\n({cardUnitPrice,productInstallmentValue,cartCardInterest})`);

assert.equal(pricing.cardUnitPrice(100), 110);
assert.equal(pricing.cardUnitPrice(799.90), 879.89);
assert.equal(pricing.cardUnitPrice(0.05), 0.06);
assert.equal(pricing.productInstallmentValue({price:100,installmentCount:1}), 110);
assert.equal(pricing.productInstallmentValue({price:100,installmentCount:5}), 22);
assert.equal(pricing.productInstallmentValue({price:100,installmentCount:10}), 11);
assert.equal(pricing.cartCardInterest([
  {item:{qty:2},product:{price:100}},
  {item:{qty:1},product:{price:799.90}}
]), 99.99);

console.log('OK preço à vista preservado e cartão com 10% em qualquer parcela');
