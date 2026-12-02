import React, { useEffect, useState } from 'react';
import { Loader2, Save, Calendar, User, Mail } from 'lucide-react';
import { api, extrairMensagemErro } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { obterIniciais } from '../lib/formatters';
import { Usuario } from '../types';

export const PerfilPage: React.FC = () => {
  const { usuario, atualizarUsuario } = useAuth();
  const { sucesso, erro } = useToast();

  const [nome, setNome] = useState(usuario?.nome || '');
  const [diaDoSalario, setDiaDoSalario] = useState<string>(String(usuario?.dia_do_salario || 1));
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (usuario) {
      setNome(usuario.nome || '');
      setDiaDoSalario(String(usuario.dia_do_salario));
    }
  }, [usuario]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const diaNum = Number(diaDoSalario);
    if (!Number.isInteger(diaNum) || diaNum < 1 || diaNum > 31) {
      erro('O dia do salário deve ser um número inteiro entre 1 e 31');
      return;
    }

    setSalvando(true);
    try {
      const res = await api.put<{ usuario: Usuario; message: string }>('/perfil', {
        nome: nome.trim(),
        dia_do_salario: diaNum,
      });
      atualizarUsuario(res.data.usuario);
      sucesso('Dados cadastrais atualizados com sucesso!');
    } catch (err) {
      erro(extrairMensagemErro(err, 'Não foi possível atualizar o perfil'));
    } finally {
      setSalvando(false);
    }
  };

  const iniciais = obterIniciais(usuario?.nome, usuario?.email);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#FAFAFA]">Meu Perfil</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Atualize seu nome e o dia base de recebimento do salário para cálculo dos períodos financeiros
        </p>
      </div>

      <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-6 sm:p-8">
        {/* Avatar puramente visual / decorativo */}
        <div className="flex items-center gap-4 pb-6 mb-6 border-b border-[#27272A]">
          <div
            aria-hidden="true"
            className="h-16 w-16 rounded-full bg-gradient-to-br from-[#f28507] to-[#d97706] flex items-center justify-center text-xl font-bold text-[#09090B] shadow-lg select-none shrink-0"
          >
            {iniciais}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#FAFAFA] truncate">
              {usuario?.nome || 'Usuário'}
            </h2>
            <p className="text-sm text-[#A1A1AA] flex items-center gap-1.5 truncate mt-0.5">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              {usuario?.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
              Nome completo
            </label>
            <div className="relative">
              <User className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                maxLength={255}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
              Dia do Salário (1 a 31)
            </label>
            <div className="relative">
              <Calendar className="h-4 w-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={1}
                max={31}
                required
                value={diaDoSalario}
                onChange={(e) => setDiaDoSalario(e.target.value)}
                className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-10 pr-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
              />
            </div>
            <p className="text-xs text-[#A1A1AA] mt-1.5">
              Define o início e o fim do seu ciclo financeiro nos relatórios de Despesa por Categoria e Limites. Em meses mais curtos, o sistema ajusta automaticamente para o último dia válido do mês.
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors disabled:opacity-60"
            >
              {salvando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
