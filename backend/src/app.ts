import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { authRouter, perfilRouter } from './routes/auth.routes';
import { categoriaRouter } from './routes/categoria.routes';
import { transacaoRouter } from './routes/transacao.routes';
import { agendamentoRouter } from './routes/agendamento.routes';
import { relatorioRouter } from './routes/relatorio.routes';
import { errorMiddleware } from './middlewares/error.middleware';

dotenv.config();

export function createApp() {
  const app = express();

  const corsOrigin = process.env.CORS_ORIGIN?.trim();
  app.use(
    cors({
      origin: corsOrigin && corsOrigin !== '*' ? [corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'] : true,
      credentials: true,
    })
  );

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/perfil', perfilRouter);
  app.use('/api/categorias', categoriaRouter);
  app.use('/api/transacoes', transacaoRouter);
  app.use('/api/agendamentos', agendamentoRouter);
  app.use('/api/relatorios', relatorioRouter);

  app.use(errorMiddleware);

  return app;
}

export const app = createApp();
