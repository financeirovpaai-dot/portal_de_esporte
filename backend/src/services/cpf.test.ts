import { validarCpf } from './cpf';

describe('validarCpf', () => {
  it('accepts a CPF with valid check digits and formatting', () => {
    expect(validarCpf('529.982.247-25')).toBe(true);
  });

  it('rejects invalid check digits, repeated numbers, and incomplete values', () => {
    expect(validarCpf('529.982.247-24')).toBe(false);
    expect(validarCpf('111.111.111-11')).toBe(false);
    expect(validarCpf('1234567890')).toBe(false);
  });
});
