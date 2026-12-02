import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'gf_auth_token';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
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
