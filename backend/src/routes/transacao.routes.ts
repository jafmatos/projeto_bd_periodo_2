import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware } from '../middlewares/auth.middleware';
import { AppError } from '../middlewares/error.middleware';

export const transacaoRouter = Router();
transacaoRouter.use(authMiddleware);

function serializarTransacao(t: {
  id: number;
  id_usuario: number;
  id_categoria: number | null;
  tipo: 'RECEITA' | 'DESPESA';
  descricao: string | null;
  valor: Prisma.Decimal;
  data_hora: Date;
  categoria?: {
    id: number;
    nome: string;
    tipo: 'RECEITA' | 'DESPESA';
    limite: Prisma.Decimal | null;
  } | null;
}) {
  return {
    id: t.id,
    id_usuario: t.id_usuario,
    id_categoria: t.id_categoria,
    tipo: t.tipo,
    descricao: t.descricao,
    valor: Number(t.valor),
    data_hora: t.data_hora.toISOString(),
    categoria: t.categoria
      ? {
          id: t.categoria.id,
          nome: t.categoria.nome,
          tipo: t.categoria.tipo,
          limite: t.categoria.limite !== null ? Number(t.categoria.limite) : null,
        }
      : null,
  };
}

const dataHoraSchema = z
  .string()
  .min(1, 'A data/hora é obrigatória')
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Data/hora inválida');

const criarTransacaoSchema = z.object({
  tipo: z.enum(['RECEITA', 'DESPESA'], {
    errorMap: () => ({ message: 'O tipo deve ser RECEITA ou DESPESA' }),
  }),
  id_categoria: z.number().int().positive().nullable().optional(),
  valor: z
    .number({ invalid_type_error: 'O valor deve ser numérico' })
    .positive('O valor deve ser maior que zero'),
  data_hora: dataHoraSchema,
  descricao: z
    .string()
    .trim()
    .max(60, 'A descrição deve ter no máximo 60 caracteres')
    .nullable()
    .optional(),
});

const atualizarTransacaoSchema = z.object({
  tipo: z
    .enum(['RECEITA', 'DESPESA'], {
      errorMap: () => ({ message: 'O tipo deve ser RECEITA ou DESPESA' }),
    })
    .optional(),
  id_categoria: z.number().int().positive().nullable().optional(),
  valor: z
    .number({ invalid_type_error: 'O valor deve ser numérico' })
    .positive('O valor deve ser maior que zero')
    .optional(),
  data_hora: dataHoraSchema.optional(),
  descricao: z
    .string()
    .trim()
    .max(60, 'A descrição deve ter no máximo 60 caracteres')
    .nullable()
    .optional(),
});

function parseIdParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Identificador inválido', 400);
  }
  return id;
}

async function validarCategoriaCompativel(
  userId: number,
  idCategoria: number | null | undefined,
  tipoEsperado: 'RECEITA' | 'DESPESA'
): Promise<void> {
  if (idCategoria === undefined || idCategoria === null) return;

  const categoria = await prisma.categoria.findFirst({
    where: { id: idCategoria, id_usuario: userId },
  });

  if (!categoria) {
    throw new AppError('Categoria não encontrada', 404);
  }

  if (categoria.tipo !== tipoEsperado) {
    throw new AppError('O tipo da categoria não corresponde ao tipo da transação', 400);
  }
}

// RF011 - Cadastro de Transação
transacaoRouter.post('/', async (req, res, next) => {
  try {
    const body = criarTransacaoSchema.parse(req.body);

    await validarCategoriaCompativel(req.userId!, body.id_categoria, body.tipo);

    const criada = await prisma.transacao.create({
      data: {
        id_usuario: req.userId!,
        id_categoria: body.id_categoria ?? null,
        tipo: body.tipo,
        valor: body.valor,
        data_hora: new Date(body.data_hora),
        descricao: body.descricao ?? null,
      },
      include: { categoria: true },
    });

    res.status(201).json({
      message: 'Transação registrada com sucesso',
      transacao: serializarTransacao(criada),
    });
  } catch (err) {
    next(err);
  }
});

// RF012 - Listagem de Transações (data_hora DESC + filtros combináveis)
transacaoRouter.get('/', async (req, res, next) => {
  try {
    const { id_categoria, data_inicio, data_fim, busca } = req.query;

    const where: Prisma.TransacaoWhereInput = {
      id_usuario: req.userId!,
    };

    if (typeof id_categoria === 'string' && id_categoria.trim() !== '') {
      const valorCat = id_categoria.trim();
      if (valorCat === 'sem_categoria' || valorCat === 'null') {
        where.id_categoria = null;
      } else {
        const parsedCat = Number(valorCat);
        if (!Number.isInteger(parsedCat) || parsedCat <= 0) {
          throw new AppError('Filtro id_categoria inválido', 400);
        }
        where.id_categoria = parsedCat;
      }
    }

    if (
      (typeof data_inicio === 'string' && data_inicio.trim() !== '') ||
      (typeof data_fim === 'string' && data_fim.trim() !== '')
    ) {
      const filtroData: Prisma.DateTimeFilter = {};

      if (typeof data_inicio === 'string' && data_inicio.trim() !== '') {
        const dtInicio = new Date(data_inicio.trim());
        if (Number.isNaN(dtInicio.getTime())) {
          throw new AppError('Filtro data_inicio inválido', 400);
        }
        filtroData.gte = dtInicio;
      }

      if (typeof data_fim === 'string' && data_fim.trim() !== '') {
        const strFim = data_fim.trim();
        const dtFim = /^\d{4}-\d{2}-\d{2}$/.test(strFim)
          ? new Date(`${strFim}T23:59:59.999Z`)
          : new Date(strFim);
        if (Number.isNaN(dtFim.getTime())) {
          throw new AppError('Filtro data_fim inválido', 400);
        }
        filtroData.lte = dtFim;
      }

      where.data_hora = filtroData;
    }

    if (typeof busca === 'string' && busca.trim() !== '') {
      where.descricao = {
        contains: busca.trim(),
        mode: 'insensitive',
      };
    }

    const transacoes = await prisma.transacao.findMany({
      where,
      include: { categoria: true },
      orderBy: [{ data_hora: 'desc' }, { id: 'desc' }],
    });

    res.status(200).json({
      transacoes: transacoes.map(serializarTransacao),
    });
  } catch (err) {
    next(err);
  }
});

// RF013 - Atualização de Transação
transacaoRouter.put('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const body = atualizarTransacaoSchema.parse(req.body);

    const existente = await prisma.transacao.findFirst({
      where: { id, id_usuario: req.userId! },
    });
    if (!existente) {
      throw new AppError('Transação não encontrada', 404);
    }

    const novoTipo = body.tipo ?? existente.tipo;
    const novaCategoriaId =
      body.id_categoria !== undefined ? body.id_categoria : existente.id_categoria;

    await validarCategoriaCompativel(req.userId!, novaCategoriaId, novoTipo);

    const atualizada = await prisma.transacao.update({
      where: { id },
      data: {
        tipo: novoTipo,
        id_categoria: novaCategoriaId,
        valor: body.valor ?? existente.valor,
        data_hora: body.data_hora !== undefined ? new Date(body.data_hora) : existente.data_hora,
        descricao: body.descricao !== undefined ? body.descricao : existente.descricao,
      },
      include: { categoria: true },
    });

    res.status(200).json({
      message: 'Transação atualizada com sucesso',
      transacao: serializarTransacao(atualizada),
    });
  } catch (err) {
    next(err);
  }
});

// RF014 - Remoção de Transação
transacaoRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);

    const existente = await prisma.transacao.findFirst({
      where: { id, id_usuario: req.userId! },
    });
    if (!existente) {
      throw new AppError('Transação não encontrada', 404);
    }

    await prisma.transacao.delete({ where: { id } });

    res.status(200).json({
      message: 'Transação removida com sucesso',
    });
  } catch (err) {
    next(err);
  }
});
