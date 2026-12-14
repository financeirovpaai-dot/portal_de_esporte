"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const auth_1 = require("../middleware/auth");
const email_1 = require("../services/email");
const cpf_1 = require("../services/cpf");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const sign = (user) => jsonwebtoken_1.default.sign({ sub: user.id, role: user.role, mustChangePassword: user.mustChangePassword ?? false }, auth_1.JWT_SECRET, { expiresIn: '8h' });
router.post('/register', async (req, res, next) => {
    try {
        const { email, password, name, foto, birthDate } = req.body;
        const cpf = typeof req.body.cpf === 'string' ? req.body.cpf.replace(/\D/g, '') : '';
        // Cadastro público só cria atletas; admin/árbitro são criados por um administrador.
        if (!email || !password || !name)
            return res.status(400).json({ message: 'E-mail, senha e nome são obrigatórios' });
        if (!(0, cpf_1.validarCpf)(cpf))
            return res.status(400).json({ message: 'Informe um CPF válido.' });
        if (typeof birthDate !== 'string' || !birthDate) {
            return res.status(400).json({ message: 'Data de nascimento é obrigatória.' });
        }
        const dataNascimento = new Date(`${birthDate}T00:00:00.000Z`);
        if (Number.isNaN(dataNascimento.getTime()) || dataNascimento.toISOString().slice(0, 10) !== birthDate) {
            return res.status(400).json({ message: 'Data de nascimento inválida.' });
        }
        if (foto !== undefined && foto !== '' && (typeof foto !== 'string' ||
            foto.length > 1_400_000 ||
            !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(foto))) {
            return res.status(400).json({ message: 'Foto inválida. Envie uma imagem JPG, PNG ou WEBP de até 1 MB.' });
        }
        if (await prisma.user.findUnique({ where: { email } }))
            return res.status(409).json({ message: 'E-mail já cadastrado' });
        const user = await prisma.user.create({
            data: {
                email,
                passwordHash: await bcryptjs_1.default.hash(password, 10),
                role: client_1.UserRole.athlete,
                atleta: { create: { name, cpf, birthDate: dataNascimento, ...(foto ? { foto } : {}) } },
            },
        });
        res.status(201).json({
            token: sign(user),
            user: { id: user.id, email: user.email, role: user.role, mustChangePassword: user.mustChangePassword },
        });
    }
    catch (e) {
        next(e);
    }
});
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const user = await prisma.user.findUnique({ where: { email: email ?? '' } });
        if (!user || !(await bcryptjs_1.default.compare(password ?? '', user.passwordHash))) {
            return res.status(401).json({ message: 'Credenciais inválidas' });
        }
        if (user.activationTokenHash) {
            return res.status(403).json({ message: 'Ative sua conta pelo link enviado ao seu e-mail.' });
        }
        res.json({
            token: sign(user),
            user: { id: user.id, email: user.email, role: user.role, mustChangePassword: user.mustChangePassword },
        });
    }
    catch (e) {
        next(e);
    }
});
router.post('/activate', async (req, res, next) => {
    try {
        const { token, newPassword } = req.body;
        if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
            return res.status(400).json({ message: 'Convite inválido ou expirado.' });
        }
        if (typeof newPassword !== 'string' || newPassword.length < 8) {
            return res.status(400).json({ message: 'A senha deve ter pelo menos 8 caracteres.' });
        }
        const tokenHash = (0, email_1.hashActivationToken)(token);
        const now = new Date();
        const user = await prisma.user.findFirst({
            where: { activationTokenHash: tokenHash, activationExpiresAt: { gt: now } },
        });
        if (!user)
            return res.status(400).json({ message: 'Convite inválido ou expirado. Solicite um novo convite ao administrador.' });
        const updated = await prisma.user.updateMany({
            where: { id: user.id, activationTokenHash: tokenHash, activationExpiresAt: { gt: now } },
            data: {
                passwordHash: await bcryptjs_1.default.hash(newPassword, 10),
                mustChangePassword: false,
                activationTokenHash: null,
                activationExpiresAt: null,
            },
        });
        if (updated.count !== 1) {
            return res.status(400).json({ message: 'Convite inválido, expirado ou já utilizado.' });
        }
        const activatedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        res.json({
            token: sign(activatedUser),
            user: {
                id: activatedUser.id,
                email: activatedUser.email,
                role: activatedUser.role,
                mustChangePassword: activatedUser.mustChangePassword,
            },
        });
    }
    catch (e) {
        next(e);
    }
});
router.post('/change-password', auth_1.authenticate, async (req, res, next) => {
    try {
        if (!req.user?.mustChangePassword) {
            return res.status(409).json({ message: 'Não há troca de senha pendente para esta conta.' });
        }
        const { currentPassword, newPassword } = req.body;
        if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
            return res.status(400).json({ message: 'Informe a senha atual e uma nova senha com pelo menos 8 caracteres.' });
        }
        if (currentPassword === newPassword) {
            return res.status(400).json({ message: 'A nova senha deve ser diferente da senha atual.' });
        }
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        if (!user || !(await bcryptjs_1.default.compare(currentPassword, user.passwordHash))) {
            return res.status(400).json({ message: 'Senha atual incorreta.' });
        }
        const updatedUser = await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: await bcryptjs_1.default.hash(newPassword, 10), mustChangePassword: false },
        });
        res.json({
            token: sign(updatedUser),
            user: { id: updatedUser.id, email: updatedUser.email, role: updatedUser.role, mustChangePassword: updatedUser.mustChangePassword },
        });
    }
    catch (e) {
        next(e);
    }
});
exports.default = router;
