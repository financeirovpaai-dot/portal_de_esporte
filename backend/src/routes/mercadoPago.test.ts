import request from 'supertest';
import app from '../app';

describe('webhook do Mercado Pago', () => {
  it('aceita notificações públicas que não são de pagamento sem autenticação de usuário', async () => {
    const response = await request(app)
      .post('/api/mercadopago/webhook')
      .query({ type: 'merchant_order' })
      .send({});

    expect(response.status).toBe(200);
  });

  it('protege as configurações e ferramentas de teste com autenticação', async () => {
    const config = await request(app).get('/api/mercadopago/config');
    const connection = await request(app).post('/api/mercadopago/test/connection').send({});
    const pix = await request(app).post('/api/mercadopago/test/pix').send({ payerEmail: 'buyer@test.com' });

    expect(config.status).toBe(401);
    expect(connection.status).toBe(401);
    expect(pix.status).toBe(401);
  });
});
