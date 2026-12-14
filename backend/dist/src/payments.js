"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBoletoCharge = exports.createCardCharge = exports.createPixCharge = void 0;
const stripe_1 = __importDefault(require("stripe"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
// Initialize Stripe (replace with real secret in production)
const stripe = new stripe_1.default(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
// ---------- PIX (stub) ----------
const createPixCharge = async (req, res, next) => {
    const { amount, description, payerInfo } = req.body;
    // In real implementation you would call your bank's PIX API or a service like Gerencianet.
    // Here we just simulate a QR code payload.
    const pixPayload = `pix://charge?amount=${amount}&desc=${encodeURIComponent(description)}`;
    res.json({ status: 'pending', method: 'PIX', payload: pixPayload });
};
exports.createPixCharge = createPixCharge;
// ---------- Stripe Card ----------
const createCardCharge = async (req, res, next) => {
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
    }
    catch (error) {
        next(error);
    }
};
exports.createCardCharge = createCardCharge;
// ---------- Boleto (stub) ----------
const createBoletoCharge = async (req, res, next) => {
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
exports.createBoletoCharge = createBoletoCharge;
// Export as router (optional, you can mount in routes/payments.ts)
const express_1 = require("express");
const router = (0, express_1.Router)();
router.post('/pix', exports.createPixCharge);
router.post('/card', exports.createCardCharge);
router.post('/boleto', exports.createBoletoCharge);
exports.default = router;
