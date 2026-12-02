import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from './error.middleware';

export interface AuthJwtPayload {
  sub: number;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      userId?: number;
      userEmail?: string;
    }
  }
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'gestao-financeira-super-secret-jwt-key-2026';
}

export function signToken(userId: number, email: string): string {
  return jwt.sign({ sub: userId, email }, getJwtSecret(), {
    expiresIn: '7d',
  });
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Token de autenticação ausente ou malformado', 401));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError('Token de autenticação ausente', 401));
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as unknown as AuthJwtPayload;
    const userId = Number(decoded.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      next(new AppError('Token inválido', 401));
      return;
    }

    req.userId = userId;
    req.userEmail = decoded.email;
    next();
  } catch {
    next(new AppError('Token inválido ou expirado', 401));
  }
}
