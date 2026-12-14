import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: { id: string; role: string; mustChangePassword: boolean };
}

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token ausente' });
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as { sub: string; role: string; mustChangePassword?: boolean };
    req.user = { id: payload.sub, role: payload.role, mustChangePassword: payload.mustChangePassword === true };
    next();
  } catch {
    res.status(401).json({ message: 'Token inválido ou expirado' });
  }
};

export const authorize = (...roles: string[]) => (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) return res.status(401).json({ message: 'Não autenticado' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ message: 'Acesso negado' });
  next();
};
