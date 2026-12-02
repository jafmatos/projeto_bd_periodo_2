import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  PieChart as PieIcon,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { api, extrairMensagemErro } from '../lib/api';
import { formatarIntervaloPeriodo, formatarMoeda } from '../lib/formatters';
import { useToast } from '../contexts/ToastContext';
import {
  RelatorioDespesaCategoriaResponse,
  RelatorioFluxoCaixaResponse,
  RelatorioLimitesDespesasResponse,
} from '../types';

type AbaRelatorio = 'CATEGORIAS' | 'LIMITES' | 'FLUXO';

const CORES_GRAFICO = [
  '#f28507',
  '#EF4444',
  '#10B981',
  '#3B82F6',
  '#A855F7',
  '#EC4899',
  '#14B8A6',
  '#EAB308',
];

export const RelatoriosPage: React.FC = () => {
  const [aba, setAba] = useState<AbaRelatorio>('CATEGORIAS');
  const [offsetCiclo, setOffsetCiclo] = useState<number>(0);
  const [mesesFluxo, setMesesFluxo] = useState<6 | 12 | 24>(6);

  const [dadosCategorias, setDadosCategorias] =
    useState<RelatorioDespesaCategoriaResponse | null>(null);
  const [dadosLimites, setDadosLimites] = useState<RelatorioLimitesDespesasResponse | null>(null);
  const [dadosFluxo, setDadosFluxo] = useState<RelatorioFluxoCaixaResponse | null>(null);
  const [carregando, setCarregando] = useState(true);

  const { erro } = useToast();

  const carregarAba = useCallback(async () => {
    setCarregando(true);
    try {
      if (aba === 'CATEGORIAS') {
        const res = await api.get<RelatorioDespesaCategoriaResponse>(
          '/relatorios/despesas-por-categoria',
          { params: { offset: offsetCiclo } }
        );
        setDadosCategorias(res.data);
      } else if (aba === 'LIMITES') {
        const res = await api.get<RelatorioLimitesDespesasResponse>(
          '/relatorios/limites-despesas',
          { params: { offset: offsetCiclo } }
        );
        setDadosLimites(res.data);
      } else {
        const res = await api.get<RelatorioFluxoCaixaResponse>('/relatorios/fluxo-caixa', {
          params: { meses: mesesFluxo },
        });
        setDadosFluxo(res.data);
      }
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao carregar dados do relatório'));
    } finally {
      setCarregando(false);
    }
  }, [aba, offsetCiclo, mesesFluxo, erro]);

  useEffect(() => {
    carregarAba();
  }, [carregarAba]);

  const periodoAtivo =
    aba === 'CATEGORIAS' ? dadosCategorias?.periodo : aba === 'LIMITES' ? dadosLimites?.periodo : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Relatórios Financeiros</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Analise despesas por categoria, limites de orçamento e histórico de fluxo de caixa
          </p>
        </div>

        {/* Seletor de Período Financeiro (RF019 / RF020) ou Meses (RF021) */}
        {aba !== 'FLUXO' ? (
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#27272A] bg-[#18181B] px-3 py-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setOffsetCiclo((v) => v - 1)}
              className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#f28507] transition-colors"
              title="Ciclo anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-center px-2">
              <span className="block text-xs font-semibold text-[#FAFAFA]">
                {periodoAtivo
                  ? formatarIntervaloPeriodo(periodoAtivo.inicio, periodoAtivo.fim)
                  : 'Carregando período...'}
              </span>
              <span className="block text-[11px] text-[#A1A1AA]">
                {offsetCiclo === 0 ? (
                  'Período financeiro atual'
                ) : (
                  <button
                    type="button"
                    onClick={() => setOffsetCiclo(0)}
                    className="text-[#f28507] hover:underline"
                  >
                    Voltar ao período atual
                  </button>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOffsetCiclo((v) => v + 1)}
              className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#f28507] transition-colors"
              title="Próximo ciclo"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="inline-flex rounded-xl border border-[#27272A] bg-[#18181B] p-1 self-start md:self-auto">
            {([6, 12, 24] as const).map((qtd) => (
              <button
                key={qtd}
                type="button"
                onClick={() => setMesesFluxo(qtd)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  mesesFluxo === qtd
                    ? 'bg-[#f28507] text-[#09090B]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                Últimos {qtd} meses
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Navegação por 3 Abas */}
      <div className="flex flex-wrap gap-2 border-b border-[#27272A] pb-3">
        <button
          type="button"
          onClick={() => setAba('CATEGORIAS')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            aba === 'CATEGORIAS'
              ? 'bg-[#f28507] text-[#09090B]'
              : 'bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A]'
          }`}
        >
          <PieIcon className="h-4 w-4" />
          Despesa por Categoria
        </button>

        <button
          type="button"
          onClick={() => setAba('LIMITES')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            aba === 'LIMITES'
              ? 'bg-[#f28507] text-[#09090B]'
              : 'bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A]'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          Limites e Despesas
        </button>

        <button
          type="button"
          onClick={() => setAba('FLUXO')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            aba === 'FLUXO'
              ? 'bg-[#f28507] text-[#09090B]'
              : 'bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A]'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          Fluxo de Caixa
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-[#f28507]" />
        </div>
      ) : aba === 'CATEGORIAS' && dadosCategorias ? (
        /* RF019 - Despesa por Categoria */
        dadosCategorias.itens.length === 0 ? (
          <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-12 text-center">
            <PieIcon className="h-10 w-10 text-[#A1A1AA] mx-auto mb-3" />
            <h3 className="text-base font-semibold text-[#FAFAFA]">
              Nenhuma despesa registrada neste período
            </h3>
            <p className="text-sm text-[#A1A1AA] mt-1">
              Altere o ciclo financeiro acima ou adicione transações de despesa.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2 rounded-xl border border-[#27272A] bg-[#18181B] p-6 flex flex-col items-center justify-center">
              <span className="text-xs uppercase tracking-wider text-[#A1A1AA] font-semibold">
                Total de Despesas no Período
              </span>
              <span className="text-2xl font-bold text-[#EF4444] mt-1 mb-4">
                {formatarMoeda(dadosCategorias.total_geral)}
              </span>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dadosCategorias.itens}
                      dataKey="total"
                      nameKey="nome_categoria"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {dadosCategorias.itens.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={CORES_GRAFICO[index % CORES_GRAFICO.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => formatarMoeda(value)}
                      contentStyle={{
                        backgroundColor: '#121214',
                        borderColor: '#27272A',
                        borderRadius: '8px',
                        color: '#FAFAFA',
                      }}
                      itemStyle={{ color: '#FAFAFA' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-3 rounded-xl border border-[#27272A] bg-[#18181B] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#27272A] bg-[#121214]">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">
                  Detalhamento Percentual por Categoria
                </h3>
              </div>
              <div className="divide-y divide-[#27272A]">
                {dadosCategorias.itens.map((item, idx) => (
                  <div
                    key={`${item.id_categoria ?? 'sem'}`}
                    className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#1E1E22]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: CORES_GRAFICO[idx % CORES_GRAFICO.length] }}
                      />
                      <span className="text-sm font-medium text-[#FAFAFA] truncate">
                        {item.nome_categoria}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-semibold text-[#FAFAFA] block">
                        {formatarMoeda(item.total)}
                      </span>
                      <span className="text-xs text-[#A1A1AA]">
                        {item.percentual.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      ) : aba === 'LIMITES' && dadosLimites ? (
        /* RF020 - Limites e Despesas */
        dadosLimites.itens.length === 0 ? (
          <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-12 text-center">
            <ShieldAlert className="h-10 w-10 text-[#A1A1AA] mx-auto mb-3" />
            <h3 className="text-base font-semibold text-[#FAFAFA]">
              Nenhuma categoria com limite configurado
            </h3>
            <p className="text-sm text-[#A1A1AA] mt-1">
              Defina um limite maior que zero nas suas categorias de Despesa para acompanhar o progresso aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dadosLimites.itens.map((item) => {
                const larguraBarra = Math.min(100, Math.max(0, item.percentual));
                const corBarra = item.estourou
                  ? '#EF4444'
                  : item.percentual >= 80
                  ? '#f28507'
                  : '#10B981';

                return (
                  <div
                    key={item.id_categoria}
                    className="rounded-xl border border-[#27272A] bg-[#18181B] p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-[#FAFAFA]">{item.nome_categoria}</h3>
                      <span
                        className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${corBarra}20`,
                          color: corBarra,
                        }}
                      >
                        {item.percentual.toFixed(1)}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-[#121214] overflow-hidden border border-[#27272A]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${larguraBarra}%`, backgroundColor: corBarra }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                      <span>
                        Gasto: <strong className="text-[#FAFAFA]">{formatarMoeda(item.gasto)}</strong>
                      </span>
                      <span>
                        Limite: <strong className="text-[#FAFAFA]">{formatarMoeda(item.limite)}</strong>
                      </span>
                    </div>

                    <div className="text-xs pt-1 border-t border-[#27272A]">
                      {item.estourou ? (
                        <span className="text-[#EF4444] font-medium">
                          Limite excedido em {formatarMoeda(Math.abs(item.restante))}
                        </span>
                      ) : (
                        <span className="text-[#10B981] font-medium">
                          Disponível dentro do limite: {formatarMoeda(item.restante)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#18181B] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#27272A] bg-[#121214] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      <th className="px-5 py-3.5">Categoria</th>
                      <th className="px-5 py-3.5 text-right">Gasto no Período</th>
                      <th className="px-5 py-3.5 text-right">Limite</th>
                      <th className="px-5 py-3.5 text-right">Saldo / Excesso</th>
                      <th className="px-5 py-3.5 text-right">% Utilizado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27272A] text-sm">
                    {dadosLimites.itens.map((item) => (
                      <tr key={item.id_categoria} className="hover:bg-[#1E1E22]">
                        <td className="px-5 py-3.5 font-medium text-[#FAFAFA]">
                          {item.nome_categoria}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#EF4444] font-medium">
                          {formatarMoeda(item.gasto)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#A1A1AA]">
                          {formatarMoeda(item.limite)}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-semibold ${
                            item.estourou ? 'text-[#EF4444]' : 'text-[#10B981]'
                          }`}
                        >
                          {formatarMoeda(item.restante)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#FAFAFA]">
                          {item.percentual.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      ) : aba === 'FLUXO' && dadosFluxo ? (
        /* RF021 - Fluxo de Caixa */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Total de Receitas ({dadosFluxo.meses}m)
              </span>
              <p className="text-2xl font-bold text-[#10B981] mt-1.5">
                {formatarMoeda(dadosFluxo.resumo.total_receitas)}
              </p>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Total de Despesas ({dadosFluxo.meses}m)
              </span>
              <p className="text-2xl font-bold text-[#EF4444] mt-1.5">
                {formatarMoeda(dadosFluxo.resumo.total_despesas)}
              </p>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Resultado Acumulado
              </span>
              <p
                className={`text-2xl font-bold mt-1.5 ${
                  dadosFluxo.resumo.resultado_total >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                }`}
              >
                {formatarMoeda(dadosFluxo.resumo.resultado_total)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-6">
            <h3 className="text-sm font-semibold text-[#FAFAFA] mb-4">
              Evolução Mensal — Receitas, Despesas e Resultado
            </h3>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dadosFluxo.historico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
                  <XAxis dataKey="label" stroke="#A1A1AA" fontSize={12} />
                  <YAxis stroke="#A1A1AA" fontSize={12} />
                  <Tooltip
                    formatter={(val: number) => formatarMoeda(val)}
                    contentStyle={{
                      backgroundColor: '#121214',
                      borderColor: '#27272A',
                      borderRadius: '8px',
                      color: '#FAFAFA',
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="total_receitas"
                    name="Receitas"
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="total_despesas"
                    name="Despesas"
                    fill="#EF4444"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="resultado_total"
                    name="Resultado"
                    stroke="#f28507"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#f28507' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-[#27272A] bg-[#18181B] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#27272A] bg-[#121214] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    <th className="px-5 py-3.5">Mês</th>
                    <th className="px-5 py-3.5 text-right">Total de Receitas</th>
                    <th className="px-5 py-3.5 text-right">Total de Despesas</th>
                    <th className="px-5 py-3.5 text-right">Resultado Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A] text-sm">
                  {dadosFluxo.historico.map((m) => (
                    <tr key={m.chave} className="hover:bg-[#1E1E22]">
                      <td className="px-5 py-3.5 font-medium text-[#FAFAFA]">{m.label}</td>
                      <td className="px-5 py-3.5 text-right text-[#10B981] font-medium">
                        {formatarMoeda(m.total_receitas)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-[#EF4444] font-medium">
                        {formatarMoeda(m.total_despesas)}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-semibold ${
                          m.resultado_total >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                        }`}
                      >
                        {formatarMoeda(m.resultado_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
