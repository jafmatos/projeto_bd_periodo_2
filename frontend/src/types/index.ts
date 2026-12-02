export type TipoLancamento = 'RECEITA' | 'DESPESA';
export type FrequenciaAgendamento = 'SEMANAL' | 'MENSAL';

export interface Usuario {
  id: number;
  nome: string | null;
  email: string;
  dia_do_salario: number;
  verificado: boolean;
}

export interface Categoria {
  id: number;
  id_usuario: number;
  nome: string;
  tipo: TipoLancamento;
  limite: number | null;
}

export interface Transacao {
  id: number;
  id_usuario: number;
  id_categoria: number | null;
  tipo: TipoLancamento;
  descricao: string | null;
  valor: number;
  data_hora: string;
  categoria: {
    id: number;
    nome: string;
    tipo: TipoLancamento;
    limite: number | null;
  } | null;
}

export interface Agendamento {
  id: number;
  id_usuario: number;
  id_categoria: number | null;
  tipo: TipoLancamento;
  descricao: string | null;
  valor: number;
  frequencia: FrequenciaAgendamento;
  dia_do_mes: number | null;
  dia_efetivo_mes: number | null;
  dia_da_semana: number | null;
  hora: string;
  ultima_conclusao: string | null;
  concluido_no_ciclo: boolean;
  categoria: {
    id: number;
    nome: string;
    tipo: TipoLancamento;
    limite: number | null;
  } | null;
}

export interface PeriodoRelatorio {
  inicio: string;
  fim: string;
  dia_do_salario: number;
  offset: number;
}

export interface ItemDespesaPorCategoria {
  id_categoria: number | null;
  nome_categoria: string;
  total: number;
  percentual: number;
}

export interface RelatorioDespesaCategoriaResponse {
  periodo: PeriodoRelatorio;
  total_geral: number;
  itens: ItemDespesaPorCategoria[];
}

export interface ItemLimiteDespesa {
  id_categoria: number;
  nome_categoria: string;
  limite: number;
  gasto: number;
  restante: number;
  percentual: number;
  estourou: boolean;
}

export interface RelatorioLimitesDespesasResponse {
  periodo: PeriodoRelatorio;
  itens: ItemLimiteDespesa[];
}

export interface ItemFluxoCaixa {
  chave: string;
  label: string;
  ano: number;
  mes: number;
  total_receitas: number;
  total_despesas: number;
  resultado_total: number;
}

export interface RelatorioFluxoCaixaResponse {
  meses: number;
  resumo: {
    total_receitas: number;
    total_despesas: number;
    resultado_total: number;
  };
  historico: ItemFluxoCaixa[];
}
