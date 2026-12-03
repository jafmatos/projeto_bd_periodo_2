import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'gf_auth_token';

function resolverApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  if (!raw) return '/api';
  if (raw.startsWith('/')) return raw.replace(/\/+$/, '') || '/api';
  const comProtocolo = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  const semBarraFinal = comProtocolo.replace(/\/+$/, '');
  return semBarraFinal.endsWith('/api') ? semBarraFinal : `${semBarraFinal}/api`;
}

export const api = axios.create({
  baseURL: resolverApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extrairMensagemErro(err: unknown, padrao = 'Ocorreu um erro inesperado'): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.error || err.response?.data?.message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return padrao;
}
