import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_STORAGE_KEY } from '../lib/api';
import { Usuario } from '../types';

interface AuthContextValue {
  usuario: Usuario | null;
  token: string | null;
  carregando: boolean;
  salvarSessao: (novoToken: string, novoUsuario: Usuario) => void;
  atualizarUsuario: (novoUsuario: Usuario) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState<boolean>(true);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUsuario(null);
  }, []);

  const salvarSessao = useCallback((novoToken: string, novoUsuario: Usuario) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, novoToken);
    setToken(novoToken);
    setUsuario(novoUsuario);
  }, []);

  const atualizarUsuario = useCallback((novoUsuario: Usuario) => {
    setUsuario(novoUsuario);
  }, []);

  useEffect(() => {
    const tokenSalvo = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!tokenSalvo) {
      setCarregando(false);
      return;
    }

    api
      .get<{ usuario: Usuario }>('/perfil')
      .then((res) => {
        setUsuario(res.data.usuario);
      })
      .catch(() => {
        logout();
      })
      .finally(() => {
        setCarregando(false);
      });
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{ usuario, token, carregando, salvarSessao, atualizarUsuario, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  }
  return ctx;
}
