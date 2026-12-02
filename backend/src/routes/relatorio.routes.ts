import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authMiddleware } from '../middlewares/auth.middleware';
import { AppError } from '../middlewares/error.middleware';
import {
  calcularPeriodoFinanceiro,
  deslocarAnoMes,
  diasNoMes,
  obterPartesSaoPaulo,
} from '../utils/periodoFinanceiro';

export const relatorioRouter = Router();
relatorioRouter.use(authMiddleware);

function arredondar2(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function resolverPeriodoDaQuery(
  diaDoSalario: number,
  query: Record<string, unknown>
): { inicio: Date; fim: Date; dia_do_salario: number; offset: number } {
  if (typeof query.data_inicio === 'string' && typeof query.data_fim === 'string') {
    const inicio = new Date(query.data_inicio);
    const fim = new Date(query.data_fim);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime()) || inicio > fim) {
      throw new AppError('Intervalo de datas inválido nos parâmetros do relatório', 400);
    }
    return { inicio, fim, dia_do_salario: diaDoSalario, offset: 0 };
  }

  let dataRef = new Date();
  if (typeof query.data_referencia === 'string' && query.data_referencia.trim() !== '') {
    const parsed = new Date(query.data_referencia.trim());
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError('Parâmetro data_referencia inválido', 400);
    }
    dataRef = parsed;
  }

  let offset = 0;
  if (query.offset !== undefined && query.offset !== '') {
    const parsedOffset = Number(query.offset);
    if (!Number.isInteger(parsedOffset) || parsedOffset < -120 || parsedOffset > 120) {
      throw new AppError('Parâmetro offset inválido', 400);
    }
    offset = parsedOffset;
  }

  const periodo = calcularPeriodoFinanceiro(diaDoSalario, dataRef, offset);
  return { ...periodo, offset };
}

// RF019 - Despesa por Categoria
relatorioRouter.get('/despesas-por-categoria', async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({ where: { id: req.userId! } });
    if (!usuario) {
      throw new AppError('Usuário não encontrado', 404);
    }

    const periodo = resolverPeriodoDaQuery(
      usuario.dia_do_salario,
      req.query as Record<string, unknown>
    );

    const despesas = await prisma.transacao.findMany({
      where: {
        id_usuario: req.userId!,
        tipo: 'DESPESA',
        data_hora: {
          gte: periodo.inicio,
          lte: periodo.fim,
        },
      },
      include: { categoria: true },
    });

    const mapa = new Map<
      string,
      { id_categoria: number | null; nome_categoria: string; total: number }
    >();

    let totalGeral = 0;

    for (const d of despesas) {
      const valor = Number(d.valor);
      totalGeral += valor;

      const chave = d.id_categoria !== null ? String(d.id_categoria) : 'sem_categoria';
      const nome = d.categoria ? d.categoria.nome : 'Sem categoria';

      const atual = mapa.get(chave);
      if (atual) {
        atual.total += valor;
      } else {
        mapa.set(chave, {
          id_categoria: d.id_categoria,
          nome_categoria: nome,
          total: valor,
        });
      }
    }

    totalGeral = arredondar2(totalGeral);

    const itens = Array.from(mapa.values())
      .map((item) => {
        const total = arredondar2(item.total);
        const percentual = totalGeral > 0 ? arredondar2((total / totalGeral) * 100) : 0;
        return {
          id_categoria: item.id_categoria,
          nome_categoria: item.nome_categoria,
          total,
          percentual,
        };
      })
      .sort((a, b) => b.total - a.total);

    res.status(200).json({
      periodo: {
        inicio: periodo.inicio.toISOString(),
        fim: periodo.fim.toISOString(),
        dia_do_salario: periodo.dia_do_salario,
        offset: periodo.offset,
      },
      total_geral: totalGeral,
      itens,
    });
  } catch (err) {
    next(err);
  }
});

// RF020 - Limites e Despesas
relatorioRouter.get('/limites-despesas', async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({ where: { id: req.userId! } });
    if (!usuario) {
      throw new AppError('Usuário não encontrado', 404);
    }

    const periodo = resolverPeriodoDaQuery(
      usuario.dia_do_salario,
      req.query as Record<string, unknown>
    );

    const categoriasComLimite = await prisma.categoria.findMany({
      where: {
        id_usuario: req.userId!,
        tipo: 'DESPESA',
        limite: { gt: 0 },
      },
      orderBy: { nome: 'asc' },
    });

    const idsCategorias = categoriasComLimite.map((c) => c.id);

    const despesas = idsCategorias.length
      ? await prisma.transacao.findMany({
          where: {
            id_usuario: req.userId!,
            tipo: 'DESPESA',
            id_categoria: { in: idsCategorias },
            data_hora: {
              gte: periodo.inicio,
              lte: periodo.fim,
            },
          },
        })
      : [];

    const gastosPorCategoria = new Map<number, number>();
    for (const d of despesas) {
      if (d.id_categoria !== null) {
        gastosPorCategoria.set(
          d.id_categoria,
          (gastosPorCategoria.get(d.id_categoria) ?? 0) + Number(d.valor)
        );
      }
    }

    const itens = categoriasComLimite.map((cat) => {
      const limite = arredondar2(Number(cat.limite));
      const gasto = arredondar2(gastosPorCategoria.get(cat.id) ?? 0);
      const restante = arredondar2(limite - gasto);
      const percentual = limite > 0 ? arredondar2((gasto / limite) * 100) : 0;

      return {
        id_categoria: cat.id,
        nome_categoria: cat.nome,
        limite,
        gasto,
        restante,
        percentual,
        estourou: gasto > limite,
      };
    });

    res.status(200).json({
      periodo: {
        inicio: periodo.inicio.toISOString(),
        fim: periodo.fim.toISOString(),
        dia_do_salario: periodo.dia_do_salario,
        offset: periodo.offset,
      },
      itens,
    });
  } catch (err) {
    next(err);
  }
});

// RF021 - Fluxo de Caixa (Padrão da API: 12 meses; aceita ?meses=6, 12, 24, etc.)
relatorioRouter.get('/fluxo-caixa', async (req, res, next) => {
  try {
    let meses = 12;
    if (req.query.meses !== undefined && req.query.meses !== '') {
      const parsed = Number(req.query.meses);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 60) {
        throw new AppError('O parâmetro meses deve ser um inteiro entre 1 e 60', 400);
      }
      meses = parsed;
    }

    const agora = new Date();
    const partesSp = obterPartesSaoPaulo(agora);
    const anoAtual = partesSp.year;
    const mesIndexAtual = partesSp.month - 1;

    const NOMES_MESES = [
      'Jan',
      'Fev',
      'Mar',
      'Abr',
      'Mai',
      'Jun',
      'Jul',
      'Ago',
      'Set',
      'Out',
      'Nov',
      'Dez',
    ];

    const buckets: {
      chave: string;
      label: string;
      ano: number;
      mes: number;
      total_receitas: number;
      total_despesas: number;
      resultado_total: number;
    }[] = [];

    const mapaBuckets = new Map<string, (typeof buckets)[number]>();

    for (let i = meses - 1; i >= 0; i--) {
      const { ano, mesIndex } = deslocarAnoMes(anoAtual, mesIndexAtual, -i);
      const mesNum = mesIndex + 1;
      const chave = `${ano}-${String(mesNum).padStart(2, '0')}`;
      const label = `${NOMES_MESES[mesIndex]}/${String(ano).slice(-2)}`;
      const item = {
        chave,
        label,
        ano,
        mes: mesNum,
        total_receitas: 0,
        total_despesas: 0,
        resultado_total: 0,
      };
      buckets.push(item);
      mapaBuckets.set(chave, item);
    }

    const primeiroBucket = buckets[0];
    const ultimoBucket = buckets[buckets.length - 1];
    // Janela ampla em UTC com folga de 1 dia para garantir precisão do agrupamento em America/Sao_Paulo
    const janelaInicioUtc = new Date(
      Date.UTC(primeiroBucket.ano, primeiroBucket.mes - 1, 1, 0, 0, 0, 0) - 24 * 60 * 60 * 1000
    );
    const ultimoDiaMesFinal = diasNoMes(ultimoBucket.ano, ultimoBucket.mes - 1);
    const janelaFimUtc = new Date(
      Date.UTC(ultimoBucket.ano, ultimoBucket.mes - 1, ultimoDiaMesFinal, 23, 59, 59, 999) +
        24 * 60 * 60 * 1000
    );

    const transacoes = await prisma.transacao.findMany({
      where: {
        id_usuario: req.userId!,
        data_hora: {
          gte: janelaInicioUtc,
          lte: janelaFimUtc,
        },
      },
    });

    for (const t of transacoes) {
      const partes = obterPartesSaoPaulo(t.data_hora);
      const chave = `${partes.year}-${String(partes.month).padStart(2, '0')}`;
      const bucket = mapaBuckets.get(chave);
      if (!bucket) continue;

      const valor = Number(t.valor);
      if (t.tipo === 'RECEITA') {
        bucket.total_receitas += valor;
      } else {
        bucket.total_despesas += valor;
      }
    }

    let somaReceitas = 0;
    let somaDespesas = 0;

    for (const b of buckets) {
      b.total_receitas = arredondar2(b.total_receitas);
      b.total_despesas = arredondar2(b.total_despesas);
      b.resultado_total = arredondar2(b.total_receitas - b.total_despesas);
      somaReceitas += b.total_receitas;
      somaDespesas += b.total_despesas;
    }

    somaReceitas = arredondar2(somaReceitas);
    somaDespesas = arredondar2(somaDespesas);

    res.status(200).json({
      meses,
      resumo: {
        total_receitas: somaReceitas,
        total_despesas: somaDespesas,
        resultado_total: arredondar2(somaReceitas - somaDespesas),
      },
      historico: buckets,
    });
  } catch (err) {
    next(err);
  }
});
