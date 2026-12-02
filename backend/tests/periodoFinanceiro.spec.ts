import { describe, expect, it } from 'vitest';
import {
  calcularPeriodoFinanceiro,
  clampDiaNoMes,
  foiConcluidoNoCicloAtual,
} from '../src/utils/periodoFinanceiro';

describe('Cálculo do Período Financeiro baseado em dia_do_salario', () => {
  it('atende exatamente ao exemplo prático obrigatório (dia_do_salario = 20 em 01/12/2026)', () => {
    const ref = new Date('2026-12-01T15:30:00.000Z');
    const periodo = calcularPeriodoFinanceiro(20, ref);

    expect(periodo.inicio.toISOString()).toBe('2026-11-20T00:00:00.000Z');
    expect(periodo.fim.toISOString()).toBe('2026-12-19T23:59:59.999Z');
    expect(periodo.dia_do_salario).toBe(20);
  });

  it('inicia no mês corrente quando o dia da referência é maior ou igual ao dia_do_salario', () => {
    const ref = new Date('2026-12-20T00:00:00.000Z');
    const periodo = calcularPeriodoFinanceiro(20, ref);

    expect(periodo.inicio.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(periodo.fim.toISOString()).toBe('2027-01-19T23:59:59.999Z');
  });

  it('aplica clamp corretamente em meses curtos (dia_do_salario = 31 em fevereiro não bissexto)', () => {
    // Em 15/02/2026 (dia 15 < 28), o ciclo começou em 31/01/2026 e vai até 27/02/2026 23:59:59.999Z
    const refMeioFev = new Date('2026-02-15T12:00:00.000Z');
    const p1 = calcularPeriodoFinanceiro(31, refMeioFev);
    expect(p1.inicio.toISOString()).toBe('2026-01-31T00:00:00.000Z');
    expect(p1.fim.toISOString()).toBe('2026-02-27T23:59:59.999Z');

    // Em 28/02/2026 (último dia de fev = dia efetivo do salário em fev), inicia novo ciclo em 28/02 até 30/03
    const refFimFev = new Date('2026-02-28T10:00:00.000Z');
    const p2 = calcularPeriodoFinanceiro(31, refFimFev);
    expect(p2.inicio.toISOString()).toBe('2026-02-28T00:00:00.000Z');
    expect(p2.fim.toISOString()).toBe('2026-03-30T23:59:59.999Z');
  });

  it('aplica clamp corretamente em ano bissexto (dia_do_salario = 31 em fevereiro de 2024)', () => {
    expect(clampDiaNoMes(2024, 1, 31)).toBe(29);
    const ref = new Date('2024-03-10T12:00:00.000Z');
    const periodo = calcularPeriodoFinanceiro(31, ref);
    expect(periodo.inicio.toISOString()).toBe('2024-02-29T00:00:00.000Z');
    expect(periodo.fim.toISOString()).toBe('2024-03-30T23:59:59.999Z');
  });

  it('funciona com dia_do_salario = 1 (mês calendário completo)', () => {
    const ref = new Date('2026-04-18T08:00:00.000Z');
    const periodo = calcularPeriodoFinanceiro(1, ref);
    expect(periodo.inicio.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    expect(periodo.fim.toISOString()).toBe('2026-04-30T23:59:59.999Z');
  });

  it('permite navegar para ciclos anteriores e seguintes via offsetCiclos', () => {
    const ref = new Date('2026-12-01T12:00:00.000Z');
    const anterior = calcularPeriodoFinanceiro(20, ref, -1);
    expect(anterior.inicio.toISOString()).toBe('2026-10-20T00:00:00.000Z');
    expect(anterior.fim.toISOString()).toBe('2026-11-19T23:59:59.999Z');
  });

  it('lança erro quando dia_do_salario está fora do intervalo válido 1..31', () => {
    expect(() => calcularPeriodoFinanceiro(0)).toThrow(RangeError);
    expect(() => calcularPeriodoFinanceiro(32)).toThrow(RangeError);
  });
});

describe('Controle de conclusão nos agendamentos (RF016)', () => {
  it('verifica conclusão semanal de domingo a sábado em America/Sao_Paulo', () => {
    // 02/12/2026 (Quarta-feira) e 29/11/2026 (Domingo da mesma semana)
    const quarta = new Date('2026-12-02T15:00:00.000Z');
    const domingoMesmaSemana = new Date('2026-11-29T14:00:00.000Z');
    const sabadoSemanaAnterior = new Date('2026-11-28T14:00:00.000Z');

    expect(foiConcluidoNoCicloAtual('SEMANAL', domingoMesmaSemana, quarta)).toBe(true);
    expect(foiConcluidoNoCicloAtual('SEMANAL', sabadoSemanaAnterior, quarta)).toBe(false);
  });

  it('verifica conclusão mensal dentro do mês calendário corrente em America/Sao_Paulo', () => {
    const dia25Dez = new Date('2026-12-25T15:00:00.000Z');
    const dia01Dez = new Date('2026-12-01T12:00:00.000Z');
    const dia30Nov = new Date('2026-11-30T18:00:00.000Z');

    expect(foiConcluidoNoCicloAtual('MENSAL', dia01Dez, dia25Dez)).toBe(true);
    expect(foiConcluidoNoCicloAtual('MENSAL', dia30Nov, dia25Dez)).toBe(false);
  });
});
