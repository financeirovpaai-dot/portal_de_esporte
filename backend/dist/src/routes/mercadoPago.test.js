"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const app_1 = __importDefault(require("../app"));
describe('webhook do Mercado Pago', () => {
    it('aceita notificações públicas que não são de pagamento sem autenticação de usuário', async () => {
        const response = await (0, supertest_1.default)(app_1.default)
            .post('/api/mercadopago/webhook')
            .query({ type: 'merchant_order' })
            .send({});
        expect(response.status).toBe(200);
    });
    it('protege as configurações e ferramentas de teste com autenticação', async () => {
        const config = await (0, supertest_1.default)(app_1.default).get('/api/mercadopago/config');
        const connection = await (0, supertest_1.default)(app_1.default).post('/api/mercadopago/test/connection').send({});
        const pix = await (0, supertest_1.default)(app_1.default).post('/api/mercadopago/test/pix').send({ payerEmail: 'buyer@test.com' });
        expect(config.status).toBe(401);
        expect(connection.status).toBe(401);
        expect(pix.status).toBe(401);
    });
});
