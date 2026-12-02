export interface PeriodoFinanceiro {
  inicio: Date;
  fim: Date;
  dia_do_salario: number;
}

export interface PartesDataLocal {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  dayOfWeek: number; // 0 (Domingo) .. 6 (Sábado)
  hour: number;
  minute: number;
}

/**
 * Retorna a quantidade de dias em um determinado mês (mesIndex: 0 = Janeiro .. 11 = Dezembro).
 */
export function diasNoMes(ano: number, mesIndex: number): number {
  return new Date(Date.UTC(ano, mesIndex + 1, 0)).getUTCDate();
}

/**
 * Ajusta (clamp) um dia desejado (1..31) para o último dia válido do mês caso o mês seja mais curto.
 */
export function clampDiaNoMes(ano: number, mesIndex: number, diaDesejado: number): number {
  const ultimoDia = diasNoMes(ano, mesIndex);
  return Math.min(Math.max(1, diaDesejado), ultimoDia);
}

/**
 * Desloca um par (ano, mesIndex 0..11) por um número inteiro de meses (positivo ou negativo).
 */
export function deslocarAnoMes(
  ano: number,
  mesIndex: number,
  offsetMeses: number
): { ano: number; mesIndex: number } {
  const totalMeses = ano * 12 + mesIndex + offsetMeses;
  const novoAno = Math.floor(totalMeses / 12);
  const novoMesIndex = ((totalMeses % 12) + 12) % 12;
  return { ano: novoAno, mesIndex: novoMesIndex };
}

/**
 * Calcula o período financeiro do usuário baseado em `dia_do_salario` (1..31).
 *
 * Regra:
 * - Se o dia da data de referência (UTC) for menor que o dia do salário efetivo naquele mês,
 *   o ciclo começou no `dia_do_salario` (com clamp) do mês anterior.
 * - Caso contrário, começou no `dia_do_salario` (com clamp) do mês corrente.
 * - O início ocorre às `00:00:00.000Z` e o término no instante imediatamente anterior ao próximo
 *   `dia_do_salario` (`23:59:59.999Z`).
 * - `offsetCiclos` permite navegar para ciclos anteriores (ex.: -1, -2) ou futuros (+1).
 */
export function calcularPeriodoFinanceiro(
  diaDoSalario: number = 1,
  dataReferencia: Date = new Date(),
  offsetCiclos: number = 0
): PeriodoFinanceiro {
  if (!Number.isInteger(diaDoSalario) || diaDoSalario < 1 || diaDoSalario > 31) {
    throw new RangeError('dia_do_salario deve ser um inteiro entre 1 e 31');
  }

  const refAno = dataReferencia.getUTCFullYear();
  const refMes = dataReferencia.getUTCMonth();
  const refDia = dataReferencia.getUTCDate();

  const diaSalarioNoMesRef = clampDiaNoMes(refAno, refMes, diaDoSalario);

  const offsetBase = refDia < diaSalarioNoMesRef ? -1 : 0;
  const inicioMesInfo = deslocarAnoMes(refAno, refMes, offsetBase + offsetCiclos);
  const proximoMesInfo = deslocarAnoMes(inicioMesInfo.ano, inicioMesInfo.mesIndex, 1);

  const diaInicio = clampDiaNoMes(inicioMesInfo.ano, inicioMesInfo.mesIndex, diaDoSalario);
  const diaProximoInicio = clampDiaNoMes(proximoMesInfo.ano, proximoMesInfo.mesIndex, diaDoSalario);

  const inicio = new Date(Date.UTC(inicioMesInfo.ano, inicioMesInfo.mesIndex, diaInicio, 0, 0, 0, 0));
  const proximoInicio = new Date(
    Date.UTC(proximoMesInfo.ano, proximoMesInfo.mesIndex, diaProximoInicio, 0, 0, 0, 0)
  );
  const fim = new Date(proximoInicio.getTime() - 1);

  return {
    inicio,
    fim,
    dia_do_salario: diaDoSalario,
  };
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/**
 * Extrai os componentes da data no fuso horário `America/Sao_Paulo`.
 */
export function obterPartesSaoPaulo(date: Date): PartesDataLocal {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';

  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const weekdayStr = get('weekday');
  const rawHour = Number(get('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get('minute'));

  return {
    year,
    month,
    day,
    dayOfWeek: WEEKDAY_MAP[weekdayStr] ?? 0,
    hour,
    minute,
  };
}

/**
 * Verifica se um agendamento foi concluído na semana atual (domingo a sábado) para `SEMANAL`
 * ou no mês calendário atual (dia 1 ao último dia do mês) para `MENSAL`, considerando `America/Sao_Paulo`.
 */
export function foiConcluidoNoCicloAtual(
  frequencia: 'SEMANAL' | 'MENSAL',
  ultimaConclusao: Date | null | undefined,
  agora: Date = new Date()
): boolean {
  if (!ultimaConclusao) return false;

  const concl = obterPartesSaoPaulo(ultimaConclusao);
  const atual = obterPartesSaoPaulo(agora);

  if (frequencia === 'MENSAL') {
    return concl.year === atual.year && concl.month === atual.month;
  }

  // Semana de Domingo (0) a Sábado (6)
  const domingoConclusaoUtc = Date.UTC(concl.year, concl.month - 1, concl.day - concl.dayOfWeek);
  const domingoAtualUtc = Date.UTC(atual.year, atual.month - 1, atual.day - atual.dayOfWeek);

  return domingoConclusaoUtc === domingoAtualUtc;
}
