"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const idadeCategoria_1 = require("./idadeCategoria");
const data = (valor) => new Date(`${valor}T00:00:00.000Z`);
describe('atletaCompativelComCategoria', () => {
    it('considera a idade completa na data de início da competição, incluindo os limites', () => {
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2010-03-15'), data('2026-03-15'), 16, 16)).toBe(true);
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2010-03-16'), data('2026-03-15'), 16, 16)).toBe(false);
    });
    it('aceita faixas abertas somente quando pelo menos um limite está configurado', () => {
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2010-01-01'), data('2026-01-01'), 16, null)).toBe(true);
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2010-01-01'), data('2026-01-01'), null, 15)).toBe(false);
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2010-01-01'), data('2026-01-01'), null, null)).toBe(false);
    });
    it('não associa automaticamente sem data de início ou para nascimento futuro', () => {
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2010-01-01'), null, 16, 18)).toBe(false);
        expect((0, idadeCategoria_1.atletaCompativelComCategoria)(data('2027-01-01'), data('2026-01-01'), 0, 18)).toBe(false);
    });
});
