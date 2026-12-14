// src/payments.ts
import { Request, Response, NextFunction } from 'express';
import Stripe from 'stripe';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Stripe (replace with real secret in production)
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');

// ---------- PIX (stub) ----------
export const createPixCharge = async (req: Request, res: Response, next: NextFunction) => {
  const { amount, description, payerInfo } = req.body;
  // In real implementation you would call your bank's PIX API or a service like Gerencianet.
  // Here we just simulate a QR code payload.
  const pixPayload = `pix://charge?amount=${amount}&desc=${encodeURIComponent(description)}`;
  res.json({ status: 'pending', method: 'PIX', payload: pixPayload });
};

// ---------- Stripe Card ----------
export const createCardCharge = async (req: Request, res: Response, next: NextFunction) => {
  const { amount, currency, token, description } = req.body;
  try {
    const charge = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // convert to cents
      currency: currency || 'brl',
      payment_method: token,
      confirm: true,
      description,
    });
    res.json({ status: charge.status, method: 'CARD', chargeId: charge.id });
  } catch (error) {
    next(error);
  }
};

// ---------- Boleto (stub) ----------
export const createBoletoCharge = async (req: Request, res: Response, next: NextFunction) => {
  const { amount, description, payerInfo } = req.body;
  // Simulate boleto generation – in production integrate with Gerencianet/BoletoAPI.
  const boletoData = {
    line: '34191.09108 60000.123456 78901.234567 1 12340000000000',
    barcode: '34191109108600001234567890123456712340000000000',
    amount,
    description,
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  };
  res.json({ status: 'pending', method: 'BOLETO', boleto: boletoData });
};

// Export as router (optional, you can mount in routes/payments.ts)
import { Router } from 'express';
const router = Router();
router.post('/pix', createPixCharge);
router.post('/card', createCardCharge);
router.post('/boleto', createBoletoCharge);
export default router;
