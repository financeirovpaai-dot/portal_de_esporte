"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorize = exports.authenticate = exports.JWT_SECRET = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
exports.JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const authenticate = (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Token ausente' });
    }
    try {
        const payload = jsonwebtoken_1.default.verify(header.slice(7), exports.JWT_SECRET);
        req.user = { id: payload.sub, role: payload.role, mustChangePassword: payload.mustChangePassword === true };
        next();
    }
    catch {
        res.status(401).json({ message: 'Token inválido ou expirado' });
    }
};
exports.authenticate = authenticate;
const authorize = (...roles) => (req, res, next) => {
    if (!req.user)
        return res.status(401).json({ message: 'Não autenticado' });
    if (!roles.includes(req.user.role))
        return res.status(403).json({ message: 'Acesso negado' });
    next();
};
exports.authorize = authorize;
