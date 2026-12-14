"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createActivationInvite = createActivationInvite;
exports.hashActivationToken = hashActivationToken;
exports.assertEmailConfigured = assertEmailConfigured;
exports.sendActivationEmail = sendActivationEmail;
const crypto_1 = require("crypto");
const node_tls_1 = require("node:tls");
const nodemailer_1 = __importDefault(require("nodemailer"));
const INVITATION_TTL_HOURS = 24;
let transporter = null;
function createActivationInvite() {
    const token = (0, crypto_1.randomBytes)(32).toString('hex');
    return {
        token,
        tokenHash: hashActivationToken(token),
        expiresAt: new Date(Date.now() + INVITATION_TTL_HOURS * 60 * 60 * 1000),
    };
}
function hashActivationToken(token) {
    return (0, crypto_1.createHash)('sha256').update(token).digest('hex');
}
function emailConfig() {
    const host = process.env.SMTP_HOST?.trim();
    const from = process.env.SMTP_FROM?.trim();
    const appUrlValue = process.env.APP_URL?.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const secureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASSWORD?.replace(/\s/g, '');
    if (!host || !from || !appUrlValue) {
        throw new Error('Configure SMTP_HOST, SMTP_FROM e APP_URL para enviar convites.');
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('SMTP_PORT deve ser uma porta válida.');
    }
    if (secureValue && !['true', 'false'].includes(secureValue)) {
        throw new Error('SMTP_SECURE deve ser true ou false.');
    }
    if (!!user !== !!pass) {
        throw new Error('SMTP_USER e SMTP_PASSWORD devem ser configurados juntos.');
    }
    let appUrl;
    try {
        appUrl = new URL(appUrlValue);
    }
    catch {
        throw new Error('APP_URL deve ser uma URL válida do portal.');
    }
    if (!['http:', 'https:'].includes(appUrl.protocol)) {
        throw new Error('APP_URL deve usar HTTP ou HTTPS.');
    }
    return {
        host,
        port,
        secure: secureValue ? secureValue === 'true' : port === 465,
        from,
        appUrl,
        ...(user && pass ? { auth: { user, pass } } : {}),
    };
}
function assertEmailConfigured() {
    emailConfig();
}
function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[character]);
}
async function sendActivationEmail({ to, name, role, token }) {
    const config = emailConfig();
    const activationUrl = new URL('/ativar-conta', config.appUrl);
    activationUrl.searchParams.set('token', token);
    const senderAddress = config.from.match(/<([^<>]+)>/)?.[1]?.trim() || config.from;
    const from = `Portal do Esporte <${senderAddress}>`;
    if (!transporter) {
        transporter = nodemailer_1.default.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            ...(config.auth ? { auth: config.auth } : {}),
            tls: { ca: [...(0, node_tls_1.getCACertificates)(), ...(0, node_tls_1.getCACertificates)('system')] },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 20_000,
        });
    }
    const safeName = escapeHtml(name);
    const link = activationUrl.toString();
    await transporter.sendMail({
        from,
        to,
        subject: `Convite para acesso de ${role} | Portal do Esporte`,
        textEncoding: 'quoted-printable',
        text: `Olá, ${name}.\n\nVocê recebeu este convite porque um administrador criou um acesso de ${role} para este endereço no Portal do Esporte.\n\nPara ativar o acesso e criar sua senha, use o link abaixo. Ele expira em ${INVITATION_TTL_HOURS} horas:\n${link}\n\nO Portal do Esporte não enviou uma senha temporária. Se você não esperava este convite ou não reconhece o Portal do Esporte, ignore esta mensagem; o acesso não será ativado.\n\nPortal do Esporte`,
        html: `<p>Olá, ${safeName}.</p><p><strong>De onde veio este convite?</strong> Um administrador criou um acesso de ${role} para este endereço no Portal do Esporte.</p><p>Para ativar o acesso e criar sua senha, use o botão abaixo. O link expira em ${INVITATION_TTL_HOURS} horas.</p><p><a href="${link}">Ativar acesso e criar senha</a></p><p>O Portal do Esporte não enviou uma senha temporária. Se você não esperava este convite ou não reconhece o Portal do Esporte, ignore esta mensagem; o acesso não será ativado.</p><p>Portal do Esporte</p>`,
    });
}
