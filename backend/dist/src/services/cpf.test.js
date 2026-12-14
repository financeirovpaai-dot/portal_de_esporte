"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cpf_1 = require("./cpf");
describe('validarCpf', () => {
    it('accepts a CPF with valid check digits and formatting', () => {
        expect((0, cpf_1.validarCpf)('529.982.247-25')).toBe(true);
    });
    it('rejects invalid check digits, repeated numbers, and incomplete values', () => {
        expect((0, cpf_1.validarCpf)('529.982.247-24')).toBe(false);
        expect((0, cpf_1.validarCpf)('111.111.111-11')).toBe(false);
        expect((0, cpf_1.validarCpf)('1234567890')).toBe(false);
    });
});
