import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Mail, Lock, Wallet } from 'lucide-react';
import { api, extrairMensagemErro } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Usuario } from '../../types';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);

  const { salvarSessao } = useAuth();
  const { sucesso, erro } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const res = await api.post<{ token: string; usuario: Usuario }>('/auth/login', {
        email,
        senha,
      });
      salvarSessao(res.data.token, res.data.usuario);
      sucesso('Login realizado com sucesso!');
      navigate('/relatorios');
    } catch (err) {
      erro(extrairMensagemErro(err, 'Falha ao realizar login'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#27272A] bg-[#18181B] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-12 w-12 rounded-xl bg-[#f28507]/15 border border-[#f28507]/30 flex items-center justify-center text-[#f28507] mb-4">
            <Wallet className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Acessar Conta</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Gerencie suas receitas, despesas e limites mensais
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">E-mail</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-[#FAFAFA]">Senha</label>
              <Link
                to="/recuperar-senha"
                className="text-xs font-medium text-[#f28507] hover:text-[#d97706] transition-colors"
              >
                Esqueceu a senha?
              </Link>
            </div>
            <div className="relative">
              <Lock className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors disabled:opacity-60 mt-2"
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Entrar
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#A1A1AA]">
          Ainda não possui conta?{' '}
          <Link
            to="/cadastro"
            className="font-semibold text-[#f28507] hover:text-[#d97706] transition-colors"
          >
            Criar conta
          </Link>
        </p>
      </div>
    </div>
  );
};
