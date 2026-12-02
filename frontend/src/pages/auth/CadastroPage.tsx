import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Mail, User, Lock, KeyRound, ArrowLeft, Wallet } from 'lucide-react';
import { api, extrairMensagemErro } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Usuario } from '../../types';

export const CadastroPage: React.FC = () => {
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacaoSenha, setConfirmacaoSenha] = useState('');
  const [enviando, setEnviando] = useState(false);

  const { salvarSessao } = useAuth();
  const { sucesso, erro } = useToast();
  const navigate = useNavigate();

  const handleIniciar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    try {
      await api.post('/auth/cadastro/iniciar', { email });
      sucesso('Código OTP enviado! Verifique seu e-mail (ou o log do servidor).');
      setEtapa(2);
    } catch (err) {
      erro(extrairMensagemErro(err, 'Não foi possível iniciar o cadastro'));
    } finally {
      setEnviando(false);
    }
  };

  const handleFinalizar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senha !== confirmacaoSenha) {
      erro('A senha e a confirmação de senha não coincidem');
      return;
    }

    setEnviando(true);
    try {
      const res = await api.post<{ token: string; usuario: Usuario }>('/auth/cadastro/finalizar', {
        email,
        nome,
        senha,
        confirmacao_senha: confirmacaoSenha,
        otp,
      });
      salvarSessao(res.data.token, res.data.usuario);
      sucesso('Cadastro concluído com sucesso!');
      navigate('/relatorios');
    } catch (err) {
      erro(extrairMensagemErro(err, 'Falha ao finalizar cadastro'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#27272A] bg-[#18181B] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-12 w-12 rounded-xl bg-[#f28507]/15 border border-[#f28507]/30 flex items-center justify-center text-[#f28507] mb-4">
            <Wallet className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Criar Conta</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            {etapa === 1
              ? 'Etapa 1 de 2 — Informe seu e-mail para receber o código OTP'
              : `Etapa 2 de 2 — Código enviado para ${email}`}
          </p>
        </div>

        <div className="flex gap-2 mb-6">
          <div className="h-1.5 flex-1 rounded-full bg-[#f28507]" />
          <div
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              etapa === 2 ? 'bg-[#f28507]' : 'bg-[#27272A]'
            }`}
          />
        </div>

        {etapa === 1 ? (
          <form onSubmit={handleIniciar} className="space-y-4">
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

            <button
              type="submit"
              disabled={enviando}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors disabled:opacity-60"
            >
              {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar código OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleFinalizar} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                Código OTP (6 dígitos)
              </label>
              <div className="relative">
                <KeyRound className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm tracking-widest font-mono text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">Nome</label>
              <div className="relative">
                <User className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Seu nome completo"
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">Senha</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                Confirmar Senha
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmacaoSenha}
                  onChange={(e) => setConfirmacaoSenha(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                disabled={enviando}
                onClick={() => setEtapa(1)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm font-medium text-[#FAFAFA] hover:bg-[#1E1E22] transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </button>
              <button
                type="submit"
                disabled={enviando}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors disabled:opacity-60"
              >
                {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar Cadastro
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-[#A1A1AA]">
          Já possui conta?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#f28507] hover:text-[#d97706] transition-colors"
          >
            Fazer login
          </Link>
        </p>
      </div>
    </div>
  );
};
