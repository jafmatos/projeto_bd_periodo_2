import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Loader2, X, Tags } from 'lucide-react';
import { api, extrairMensagemErro } from '../lib/api';
import { formatarMoeda } from '../lib/formatters';
import { useToast } from '../contexts/ToastContext';
import { ConfirmModal } from '../components/ConfirmModal';
import { Categoria, TipoLancamento } from '../types';

export const CategoriasPage: React.FC = () => {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [modalAberto, setModalAberto] = useState(false);
  const [editando, setEditando] = useState<Categoria | null>(null);
  const [tipo, setTipo] = useState<TipoLancamento>('DESPESA');
  const [nome, setNome] = useState('');
  const [limiteStr, setLimiteStr] = useState('');
  const [salvando, setSalvando] = useState(false);

  const [paraRemover, setParaRemover] = useState<Categoria | null>(null);
  const [removendo, setRemovendo] = useState(false);

  const { sucesso, erro } = useToast();

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await api.get<{ categorias: Categoria[] }>('/categorias');
      setCategorias(res.data.categorias);
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao listar categorias'));
    } finally {
      setCarregando(false);
    }
  }, [erro]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const abrirNova = () => {
    setEditando(null);
    setTipo('DESPESA');
    setNome('');
    setLimiteStr('');
    setModalAberto(true);
  };

  const abrirEdicao = (cat: Categoria) => {
    setEditando(cat);
    setTipo(cat.tipo);
    setNome(cat.nome);
    setLimiteStr(cat.limite !== null ? String(cat.limite) : '');
    setModalAberto(true);
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();

    let limitePayload: number | null = null;
    if (tipo === 'DESPESA' && limiteStr.trim() !== '') {
      const parsed = Number(limiteStr.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed <= 0) {
        erro('O limite deve ser um valor maior que zero');
        return;
      }
      limitePayload = parsed;
    }

    setSalvando(true);
    try {
      if (editando) {
        await api.put(`/categorias/${editando.id}`, {
          tipo,
          nome: nome.trim(),
          limite: tipo === 'DESPESA' ? limitePayload : null,
        });
        sucesso('Categoria atualizada com sucesso!');
      } else {
        await api.post('/categorias', {
          tipo,
          nome: nome.trim(),
          limite: tipo === 'DESPESA' ? limitePayload : null,
        });
        sucesso('Categoria cadastrada com sucesso!');
      }
      setModalAberto(false);
      await carregar();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao salvar categoria'));
    } finally {
      setSalvando(false);
    }
  };

  const handleConfirmarRemocao = async () => {
    if (!paraRemover) return;
    setRemovendo(true);
    try {
      await api.delete(`/categorias/${paraRemover.id}`);
      sucesso('Categoria removida! Lançamentos vinculados ficaram Sem categoria.');
      setParaRemover(null);
      await carregar();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao remover categoria'));
    } finally {
      setRemovendo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Categorias</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Organize suas receitas e despesas e defina limites mensais de gasto
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNova}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Adicionar Categoria
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#f28507]" />
        </div>
      ) : categorias.length === 0 ? (
        <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-12 text-center">
          <Tags className="h-10 w-10 text-[#A1A1AA] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#FAFAFA]">Nenhuma categoria cadastrada</h3>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Crie sua primeira categoria de receita ou despesa para classificar seus lançamentos.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#27272A] bg-[#18181B] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#27272A] bg-[#121214] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Nome</th>
                  <th className="px-5 py-3.5">Tipo</th>
                  <th className="px-5 py-3.5">Limite de Gasto</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A] text-sm">
                {categorias.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#1E1E22] transition-colors">
                    <td className="px-5 py-4 font-medium text-[#FAFAFA]">{cat.nome}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          cat.tipo === 'RECEITA'
                            ? 'bg-[#10B981]/15 text-[#10B981]'
                            : 'bg-[#EF4444]/15 text-[#EF4444]'
                        }`}
                      >
                        {cat.tipo === 'RECEITA' ? 'Receita' : 'Despesa'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-[#A1A1AA]">
                      {cat.tipo === 'DESPESA' && cat.limite !== null
                        ? formatarMoeda(cat.limite)
                        : '—'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEdicao(cat)}
                          className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#f28507] transition-colors"
                          title="Editar categoria"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setParaRemover(cat)}
                          className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#EF4444] transition-colors"
                          title="Remover categoria"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Categoria */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#27272A] bg-[#18181B] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-[#FAFAFA]">
                {editando ? 'Editar Categoria' : 'Nova Categoria'}
              </h2>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSalvar} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">Tipo</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTipo('DESPESA')}
                    className={`rounded-lg border py-2.5 text-sm font-semibold transition-colors ${
                      tipo === 'DESPESA'
                        ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]'
                        : 'border-[#27272A] bg-[#121214] text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Despesa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTipo('RECEITA');
                      setLimiteStr('');
                    }}
                    className={`rounded-lg border py-2.5 text-sm font-semibold transition-colors ${
                      tipo === 'RECEITA'
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                        : 'border-[#27272A] bg-[#121214] text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Receita
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-sm font-medium text-[#FAFAFA]">Nome</label>
                  <span className="text-xs text-[#A1A1AA]">{nome.length}/40</span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Alimentação, Salário..."
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
                />
              </div>

              {tipo === 'DESPESA' && (
                <div>
                  <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                    Limite de Gasto Mensal (Opcional — R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={limiteStr}
                    onChange={(e) => setLimiteStr(e.target.value)}
                    placeholder="Ex.: 1200.00"
                    className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none focus:ring-1 focus:ring-[#f28507]"
                  />
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => setModalAberto(false)}
                  className="rounded-lg border border-[#27272A] bg-[#121214] px-4 py-2 text-sm font-medium text-[#FAFAFA] hover:bg-[#1E1E22]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2 text-sm font-semibold text-[#09090B] disabled:opacity-60"
                >
                  {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        aberto={Boolean(paraRemover)}
        titulo="Remover Categoria"
        descricao={`Tem certeza que deseja remover a categoria "${paraRemover?.nome}"? Suas transações e agendamentos vinculados não serão apagados — ficarão apenas como "Sem categoria".`}
        carregando={removendo}
        onConfirmar={handleConfirmarRemocao}
        onCancelar={() => setParaRemover(null)}
      />
    </div>
  );
};
