import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware } from '../middlewares/auth.middleware';
import { AppError } from '../middlewares/error.middleware';

export const categoriaRouter = Router();
categoriaRouter.use(authMiddleware);

function serializarCategoria(c: {
  id: number;
  id_usuario: number;
  nome: string;
  tipo: 'RECEITA' | 'DESPESA';
  limite: Prisma.Decimal | null;
}) {
  return {
    id: c.id,
    id_usuario: c.id_usuario,
    nome: c.nome,
    tipo: c.tipo,
    limite: c.limite !== null ? Number(c.limite) : null,
  };
}

const criarCategoriaSchema = z.object({
  tipo: z.enum(['RECEITA', 'DESPESA'], {
    errorMap: () => ({ message: 'O tipo deve ser RECEITA ou DESPESA' }),
  }),
  nome: z
    .string()
    .trim()
    .min(1, 'O nome da categoria é obrigatório')
    .max(40, 'O nome da categoria deve ter no máximo 40 caracteres'),
  limite: z
    .number({ invalid_type_error: 'O limite deve ser numérico' })
    .positive('O limite deve ser maior que zero')
    .nullable()
    .optional(),
});

const atualizarCategoriaSchema = z.object({
  tipo: z
    .enum(['RECEITA', 'DESPESA'], {
      errorMap: () => ({ message: 'O tipo deve ser RECEITA ou DESPESA' }),
    })
    .optional(),
  nome: z
    .string()
    .trim()
    .min(1, 'O nome da categoria não pode ser vazio')
    .max(40, 'O nome da categoria deve ter no máximo 40 caracteres')
    .optional(),
  limite: z
    .number({ invalid_type_error: 'O limite deve ser numérico' })
    .positive('O limite deve ser maior que zero')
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

// RF007 - Cadastro de Categoria
categoriaRouter.post('/', async (req, res, next) => {
  try {
    const { tipo, nome, limite } = criarCategoriaSchema.parse(req.body);

    if (tipo === 'RECEITA' && limite !== undefined && limite !== null) {
      throw new AppError('Limite de gasto é aplicável apenas para categorias de DESPESA', 400);
    }

    const criada = await prisma.categoria.create({
      data: {
        id_usuario: req.userId!,
        tipo,
        nome,
        limite: tipo === 'DESPESA' && limite !== undefined ? limite : null,
      },
    });

    res.status(201).json({
      message: 'Categoria criada com sucesso',
      categoria: serializarCategoria(criada),
    });
  } catch (err) {
    next(err);
  }
});

// RF008 - Listagem de Categorias
categoriaRouter.get('/', async (req, res, next) => {
  try {
    const categorias = await prisma.categoria.findMany({
      where: { id_usuario: req.userId! },
      orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    });

    res.status(200).json({
      categorias: categorias.map(serializarCategoria),
    });
  } catch (err) {
    next(err);
  }
});

// RF009 - Atualização de Categoria
categoriaRouter.put('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const body = atualizarCategoriaSchema.parse(req.body);

    const existente = await prisma.categoria.findFirst({
      where: { id, id_usuario: req.userId! },
    });
    if (!existente) {
      throw new AppError('Categoria não encontrada', 404);
    }

    const novoTipo = body.tipo ?? existente.tipo;

    if (novoTipo !== existente.tipo) {
      const [qtdTransacoes, qtdAgendamentos] = await Promise.all([
        prisma.transacao.count({ where: { id_categoria: id } }),
        prisma.agendamento.count({ where: { id_categoria: id } }),
      ]);

      if (qtdTransacoes > 0 || qtdAgendamentos > 0) {
        throw new AppError(
          'Não é possível alterar o tipo de uma categoria que possui transações ou agendamentos vinculados',
          409
        );
      }
    }

    if (novoTipo === 'RECEITA' && body.limite !== undefined && body.limite !== null) {
      throw new AppError('Limite de gasto é aplicável apenas para categorias de DESPESA', 400);
    }

    let novoLimite: Prisma.Decimal | number | null;
    if (novoTipo === 'RECEITA') {
      novoLimite = null;
    } else if (body.limite !== undefined) {
      novoLimite = body.limite;
    } else {
      novoLimite = existente.limite;
    }

    const atualizada = await prisma.categoria.update({
      where: { id },
      data: {
        tipo: novoTipo,
        nome: body.nome ?? existente.nome,
        limite: novoLimite,
      },
    });

    res.status(200).json({
      message: 'Categoria atualizada com sucesso',
      categoria: serializarCategoria(atualizada),
    });
  } catch (err) {
    next(err);
  }
});

// RF010 - Remoção de Categoria
categoriaRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);

    const existente = await prisma.categoria.findFirst({
      where: { id, id_usuario: req.userId! },
    });
    if (!existente) {
      throw new AppError('Categoria não encontrada', 404);
    }

    await prisma.categoria.delete({ where: { id } });

    res.status(200).json({
      message: 'Categoria removida com sucesso',
    });
  } catch (err) {
    next(err);
  }
});
