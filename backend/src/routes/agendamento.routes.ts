import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware } from '../middlewares/auth.middleware';
import { AppError } from '../middlewares/error.middleware';
import {
  clampDiaNoMes,
  foiConcluidoNoCicloAtual,
  obterPartesSaoPaulo,
} from '../utils/periodoFinanceiro';

export const agendamentoRouter = Router();
agendamentoRouter.use(authMiddleware);

function serializarAgendamento(
  a: {
    id: number;
    id_usuario: number;
    id_categoria: number | null;
    tipo: 'RECEITA' | 'DESPESA';
    descricao: string | null;
    valor: Prisma.Decimal;
    frequencia: 'SEMANAL' | 'MENSAL';
    dia_do_mes: number | null;
    dia_da_semana: number | null;
    hora: string;
    ultima_conclusao: Date | null;
    categoria?: {
      id: number;
      nome: string;
      tipo: 'RECEITA' | 'DESPESA';
      limite: Prisma.Decimal | null;
    } | null;
  },
  agora: Date = new Date()
) {
  const partesAgora = obterPartesSaoPaulo(agora);
  const diaEfetivoMes =
    a.frequencia === 'MENSAL' && a.dia_do_mes !== null
      ? clampDiaNoMes(partesAgora.year, partesAgora.month - 1, a.dia_do_mes)
      : null;

  return {
    id: a.id,
    id_usuario: a.id_usuario,
    id_categoria: a.id_categoria,
    tipo: a.tipo,
    descricao: a.descricao,
    valor: Number(a.valor),
    frequencia: a.frequencia,
    dia_do_mes: a.dia_do_mes,
    dia_efetivo_mes: diaEfetivoMes,
    dia_da_semana: a.dia_da_semana,
    hora: a.hora,
    ultima_conclusao: a.ultima_conclusao ? a.ultima_conclusao.toISOString() : null,
    concluido_no_ciclo: foiConcluidoNoCicloAtual(a.frequencia, a.ultima_conclusao, agora),
    categoria: a.categoria
      ? {
          id: a.categoria.id,
          nome: a.categoria.nome,
          tipo: a.categoria.tipo,
          limite: a.categoria.limite !== null ? Number(a.categoria.limite) : null,
        }
      : null,
  };
}

const horaRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const criarAgendamentoSchema = z
  .object({
    tipo: z.enum(['RECEITA', 'DESPESA'], {
      errorMap: () => ({ message: 'O tipo deve ser RECEITA ou DESPESA' }),
    }),
    valor: z
      .number({ invalid_type_error: 'O valor deve ser numérico' })
      .positive('O valor deve ser maior que zero'),
    descricao: z
      .string()
      .trim()
      .max(60, 'A descrição deve ter no máximo 60 caracteres')
      .nullable()
      .optional(),
    id_categoria: z.number().int().positive().nullable().optional(),
    frequencia: z.enum(['SEMANAL', 'MENSAL'], {
      errorMap: () => ({ message: 'A frequência deve ser SEMANAL ou MENSAL' }),
    }),
    dia_da_semana: z
      .number()
      .int('O dia da semana deve ser inteiro')
      .min(0, 'O dia da semana deve ser entre 0 (Domingo) e 6 (Sábado)')
      .max(6, 'O dia da semana deve ser entre 0 (Domingo) e 6 (Sábado)')
      .nullable()
      .optional(),
    dia_do_mes: z
      .number()
      .int('O dia do mês deve ser inteiro')
      .min(1, 'O dia do mês deve ser entre 1 e 31')
      .max(31, 'O dia do mês deve ser entre 1 e 31')
      .nullable()
      .optional(),
    hora: z
      .string()
      .trim()
      .regex(horaRegex, 'Horário inválido (formato esperado HH:mm em 24h)'),
  })
  .superRefine((data, ctx) => {
    if (data.frequencia === 'SEMANAL' && (data.dia_da_semana === undefined || data.dia_da_semana === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dia_da_semana'],
        message: 'dia_da_semana (0 a 6) é obrigatório quando a frequência é SEMANAL',
      });
    }
    if (data.frequencia === 'MENSAL' && (data.dia_do_mes === undefined || data.dia_do_mes === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dia_do_mes'],
        message: 'dia_do_mes (1 a 31) é obrigatório quando a frequência é MENSAL',
      });
    }
  });

const atualizarAgendamentoSchema = z.object({
  tipo: z
    .enum(['RECEITA', 'DESPESA'], {
      errorMap: () => ({ message: 'O tipo deve ser RECEITA ou DESPESA' }),
    })
    .optional(),
  valor: z
    .number({ invalid_type_error: 'O valor deve ser numérico' })
    .positive('O valor deve ser maior que zero')
    .optional(),
  descricao: z
    .string()
    .trim()
    .max(60, 'A descrição deve ter no máximo 60 caracteres')
    .nullable()
    .optional(),
  id_categoria: z.number().int().positive().nullable().optional(),
  frequencia: z
    .enum(['SEMANAL', 'MENSAL'], {
      errorMap: () => ({ message: 'A frequência deve ser SEMANAL ou MENSAL' }),
    })
    .optional(),
  dia_da_semana: z
    .number()
    .int('O dia da semana deve ser inteiro')
    .min(0, 'O dia da semana deve ser entre 0 (Domingo) e 6 (Sábado)')
    .max(6, 'O dia da semana deve ser entre 0 (Domingo) e 6 (Sábado)')
    .nullable()
    .optional(),
  dia_do_mes: z
    .number()
    .int('O dia do mês deve ser inteiro')
    .min(1, 'O dia do mês deve ser entre 1 e 31')
    .max(31, 'O dia do mês deve ser entre 1 e 31')
    .nullable()
    .optional(),
  hora: z
    .string()
    .trim()
    .regex(horaRegex, 'Horário inválido (formato esperado HH:mm em 24h)')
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
    throw new AppError('O tipo da categoria não corresponde ao tipo do agendamento', 400);
  }
}

// RF015 - Cadastro de Agendamento
agendamentoRouter.post('/', async (req, res, next) => {
  try {
    const body = criarAgendamentoSchema.parse(req.body);

    await validarCategoriaCompativel(req.userId!, body.id_categoria, body.tipo);

    const criado = await prisma.agendamento.create({
      data: {
        id_usuario: req.userId!,
        id_categoria: body.id_categoria ?? null,
        tipo: body.tipo,
        valor: body.valor,
        descricao: body.descricao ?? null,
        frequencia: body.frequencia,
        dia_da_semana: body.frequencia === 'SEMANAL' ? body.dia_da_semana! : null,
        dia_do_mes: body.frequencia === 'MENSAL' ? body.dia_do_mes! : null,
        hora: body.hora,
      },
      include: { categoria: true },
    });

    res.status(201).json({
      message: 'Agendamento criado com sucesso',
      agendamento: serializarAgendamento(criado),
    });
  } catch (err) {
    next(err);
  }
});

// RF016 - Listagem de Agendamentos
agendamentoRouter.get('/', async (req, res, next) => {
  try {
    const agendamentos = await prisma.agendamento.findMany({
      where: { id_usuario: req.userId! },
      include: { categoria: true },
      orderBy: [{ id: 'desc' }],
    });

    const agora = new Date();
    res.status(200).json({
      agendamentos: agendamentos.map((a) => serializarAgendamento(a, agora)),
    });
  } catch (err) {
    next(err);
  }
});

// RF016 - Conclusão de Agendamento no Ciclo Atual + Geração de Transação
agendamentoRouter.patch('/:id/concluir', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);

    const existente = await prisma.agendamento.findFirst({
      where: { id, id_usuario: req.userId! },
      include: { categoria: true },
    });

    if (!existente) {
      throw new AppError('Agendamento não encontrado', 404);
    }

    const agora = new Date();
    if (foiConcluidoNoCicloAtual(existente.frequencia, existente.ultima_conclusao, agora)) {
      throw new AppError('Este agendamento já foi concluído no ciclo vigente', 409);
    }

    const [agendamentoAtualizado, transacaoCriada] = await prisma.$transaction([
      prisma.agendamento.update({
        where: { id },
        data: { ultima_conclusao: agora },
        include: { categoria: true },
      }),
      prisma.transacao.create({
        data: {
          id_usuario: req.userId!,
          id_categoria: existente.id_categoria,
          tipo: existente.tipo,
          descricao: existente.descricao,
          valor: existente.valor,
          data_hora: agora,
        },
        include: { categoria: true },
      }),
    ]);

    res.status(200).json({
      message: 'Agendamento concluído e transação gerada com sucesso',
      agendamento: serializarAgendamento(agendamentoAtualizado, agora),
      transacao: {
        id: transacaoCriada.id,
        id_usuario: transacaoCriada.id_usuario,
        id_categoria: transacaoCriada.id_categoria,
        tipo: transacaoCriada.tipo,
        descricao: transacaoCriada.descricao,
        valor: Number(transacaoCriada.valor),
        data_hora: transacaoCriada.data_hora.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// RF017 - Atualização de Agendamento
agendamentoRouter.put('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const body = atualizarAgendamentoSchema.parse(req.body);

    const existente = await prisma.agendamento.findFirst({
      where: { id, id_usuario: req.userId! },
    });
    if (!existente) {
      throw new AppError('Agendamento não encontrado', 404);
    }

    const novoTipo = body.tipo ?? existente.tipo;
    const novaCategoriaId =
      body.id_categoria !== undefined ? body.id_categoria : existente.id_categoria;
    const novaFrequencia = body.frequencia ?? existente.frequencia;

    await validarCategoriaCompativel(req.userId!, novaCategoriaId, novoTipo);

    let novoDiaSemana: number | null = null;
    let novoDiaMes: number | null = null;

    if (novaFrequencia === 'SEMANAL') {
      const candidato =
        body.dia_da_semana !== undefined ? body.dia_da_semana : existente.dia_da_semana;
      if (candidato === null || candidato === undefined) {
        throw new AppError(
          'dia_da_semana (0 a 6) é obrigatório quando a frequência é SEMANAL',
          400
        );
      }
      novoDiaSemana = candidato;
      novoDiaMes = null;
    } else {
      const candidato = body.dia_do_mes !== undefined ? body.dia_do_mes : existente.dia_do_mes;
      if (candidato === null || candidato === undefined) {
        throw new AppError(
          'dia_do_mes (1 a 31) é obrigatório quando a frequência é MENSAL',
          400
        );
      }
      novoDiaMes = candidato;
      novoDiaSemana = null;
    }

    const atualizado = await prisma.agendamento.update({
      where: { id },
      data: {
        tipo: novoTipo,
        id_categoria: novaCategoriaId,
        valor: body.valor ?? existente.valor,
        descricao: body.descricao !== undefined ? body.descricao : existente.descricao,
        frequencia: novaFrequencia,
        dia_da_semana: novoDiaSemana,
        dia_do_mes: novoDiaMes,
        hora: body.hora ?? existente.hora,
      },
      include: { categoria: true },
    });

    res.status(200).json({
      message: 'Agendamento atualizado com sucesso',
      agendamento: serializarAgendamento(atualizado),
    });
  } catch (err) {
    next(err);
  }
});

// RF018 - Remoção de Agendamento
agendamentoRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);

    const existente = await prisma.agendamento.findFirst({
      where: { id, id_usuario: req.userId! },
    });
    if (!existente) {
      throw new AppError('Agendamento não encontrado', 404);
    }

    await prisma.agendamento.delete({ where: { id } });

    res.status(200).json({
      message: 'Agendamento removido com sucesso',
    });
  } catch (err) {
    next(err);
  }
});
