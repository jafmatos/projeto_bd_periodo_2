export const DIAS_SEMANA = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatarMoeda(valor: number): string {
  return brlFormatter.format(Number.isFinite(valor) ? valor : 0);
}

export function formatarDataHora(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';

  const formatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return formatter.format(dt).replace(',', '');
}

export function formatarDataPeriodoUtc(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const dia = String(dt.getUTCDate()).padStart(2, '0');
  const mes = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const ano = dt.getUTCFullYear();
  return `${dia}/${mes}/${ano}`;
}

export function formatarIntervaloPeriodo(inicioIso: string, fimIso: string): string {
  return `${formatarDataPeriodoUtc(inicioIso)} a ${formatarDataPeriodoUtc(fimIso)}`;
}

export function isoParaDatetimeLocal(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);

  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? '00';
  const hora = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hora}:${get('minute')}`;
}

export function datetimeLocalParaIso(valorLocal: string): string {
  if (!valorLocal) return new Date().toISOString();
  // Interpreta o horário digitado no fuso de São Paulo (-03:00) e converte para UTC ISO
  const comOffset = valorLocal.length === 16 ? `${valorLocal}:00-03:00` : `${valorLocal}-03:00`;
  const parsed = new Date(comOffset);
  return Number.isNaN(parsed.getTime()) ? new Date(valorLocal).toISOString() : parsed.toISOString();
}

export function obterIniciais(nome?: string | null, email?: string): string {
  if (nome && nome.trim().length > 0) {
    const partes = nome.trim().split(/\s+/);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
    }
    return partes[0].slice(0, 2).toUpperCase();
  }
  if (email && email.length > 0) {
    return email.slice(0, 2).toUpperCase();
  }
  return 'US';
}
