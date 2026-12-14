"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validarCpf = validarCpf;
function validarCpf(value) {
    const cpf = value.replace(/\D/g, '');
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf))
        return false;
    const calcularDigito = (length) => {
        const total = cpf.slice(0, length).split('').reduce((sum, digit, index) => sum + Number(digit) * (length + 1 - index), 0);
        const resto = total % 11;
        return resto < 2 ? 0 : 11 - resto;
    };
    return calcularDigito(9) === Number(cpf[9]) && calcularDigito(10) === Number(cpf[10]);
}
