import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  Search,
  ArrowLeftRight,
  RotateCcw,
} from 'lucide-react';
import { api, extrairMensagemErro } from '../lib/api';
import {
  datetimeLocalParaIso,
  formatarDataHora,
  formatarMoeda,
  isoParaDatetimeLocal,
} from '../lib/formatters';
import { useToast } from '../contexts/ToastContext';
import { ConfirmModal } from '../components/ConfirmModal';
import { Categoria, TipoLancamento, Transacao } from '../types';

export const TransacoesPage: React.FC = () => {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);

  // Filtros combináveis (RF012)
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [filtroBusca, setFiltroBusca] = useState('');

  // Modal Criar/Editar
  const [modalAberto, setModalAberto] = useState(false);
  const [editando, setEditando] = useState<Transacao | null>(null);
  const [tipo, setTipo] = useState<TipoLancamento>('DESPESA');
  const [idCategoria, setIdCategoria] = useState<string>('');
  const [valorStr, setValorStr] = useState('');
  const [dataHoraLocal, setDataHoraLocal] = useState('');
  const [descricao, setDescricao] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Modal Remover
  const [paraRemover, setParaRemover] = useState<Transacao | null>(null);
  const [removendo, setRemovendo] = useState(false);

  const { sucesso, erro } = useToast();

  const carregarCategorias = useCallback(async () => {
    try {
      const res = await api.get<{ categorias: Categoria[] }>('/categorias');
      setCategorias(res.data.categorias);
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao carregar categorias'));
    }
  }, [erro]);

  const carregarTransacoes = useCallback(async () => {
    setCarregando(true);
    try {
      const params: Record<string, string> = {};
      if (filtroCategoria) params.id_categoria = filtroCategoria;
      if (filtroDataInicio) params.data_inicio = `${filtroDataInicio}T00:00:00-03:00`;
      if (filtroDataFim) params.data_fim = `${filtroDataFim}T23:59:59.999-03:00`;
      if (filtroBusca.trim()) params.busca = filtroBusca.trim();

      const res = await api.get<{ transacoes: Transacao[] }>('/transacoes', { params });
      setTransacoes(res.data.transacoes);
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao listar transações'));
    } finally {
      setCarregando(false);
    }
  }, [filtroCategoria, filtroDataInicio, filtroDataFim, filtroBusca, erro]);

  useEffect(() => {
    carregarCategorias();
  }, [carregarCategorias]);

  useEffect(() => {
    carregarTransacoes();
  }, [carregarTransacoes]);

  const limparFiltros = () => {
    setFiltroCategoria('');
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setFiltroBusca('');
  };

  const abrirNova = () => {
    setEditando(null);
    setTipo('DESPESA');
    setIdCategoria('');
    setValorStr('');
    setDataHoraLocal(isoParaDatetimeLocal());
    setDescricao('');
    setModalAberto(true);
  };

  const abrirEdicao = (t: Transacao) => {
    setEditando(t);
    setTipo(t.tipo);
    setIdCategoria(t.id_categoria !== null ? String(t.id_categoria) : '');
    setValorStr(String(t.valor));
    setDataHoraLocal(isoParaDatetimeLocal(t.data_hora));
    setDescricao(t.descricao || '');
    setModalAberto(true);
  };

  const trocarTipoModal = (novoTipo: TipoLancamento) => {
    setTipo(novoTipo);
    if (idCategoria) {
      const cat = categorias.find((c) => c.id === Number(idCategoria));
      if (!cat || cat.tipo !== novoTipo) {
        setIdCategoria('');
      }
    }
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const valorNum = Number(valorStr.replace(',', '.'));
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      erro('Informe um valor maior que zero');
      return;
    }

    const payload = {
      tipo,
      id_categoria: idCategoria ? Number(idCategoria) : null,
      valor: valorNum,
      data_hora: datetimeLocalParaIso(dataHoraLocal),
      descricao: descricao.trim() || null,
    };

    setSalvando(true);
    try {
      if (editando) {
        await api.put(`/transacoes/${editando.id}`, payload);
        sucesso('Transação atualizada com sucesso!');
      } else {
        await api.post('/transacoes', payload);
        sucesso('Transação adicionada com sucesso!');
      }
      setModalAberto(false);
      await carregarTransacoes();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao salvar transação'));
    } finally {
      setSalvando(false);
    }
  };

  const handleConfirmarRemocao = async () => {
    if (!paraRemover) return;
    setRemovendo(true);
    try {
      await api.delete(`/transacoes/${paraRemover.id}`);
      sucesso('Transação removida com sucesso!');
      setParaRemover(null);
      await carregarTransacoes();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao remover transação'));
    } finally {
      setRemovendo(false);
    }
  };

  const categoriasCompativeis = categorias.filter((c) => c.tipo === tipo);
  const temFiltros = Boolean(
    filtroCategoria || filtroDataInicio || filtroDataFim || filtroBusca.trim()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Transações</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Registre e consulte todas as suas receitas e despesas ordenadas das mais recentes
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNova}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Adicionar Transação
        </button>
      </div>

      {/* Barra de Filtros Combináveis (RF012) */}
      <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
              Pesquisar descrição
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filtroBusca}
                onChange={(e) => setFiltroBusca(e.target.value)}
                placeholder="Buscar por texto..."
                className="w-full rounded-lg border border-[#27272A] bg-[#121214] pl-9 pr-3 py-2 text-sm text-[#FAFAFA] placeholder-[#A1A1AA]/60 focus:border-[#f28507] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1">Categoria</label>
            <select
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
              className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
            >
              <option value="">Todas as categorias</option>
              <option value="sem_categoria">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nome} ({c.tipo === 'RECEITA' ? 'Receita' : 'Despesa'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1">Data Início</label>
            <input
              type="date"
              value={filtroDataInicio}
              onChange={(e) => setFiltroDataInicio(e.target.value)}
              className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1">Data Fim</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={filtroDataFim}
                onChange={(e) => setFiltroDataFim(e.target.value)}
                className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
              />
              {temFiltros && (
                <button
                  type="button"
                  onClick={limparFiltros}
                  title="Limpar filtros"
                  className="shrink-0 rounded-lg border border-[#27272A] bg-[#121214] px-2.5 text-[#A1A1AA] hover:text-[#f28507] hover:border-[#f28507]/40 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#f28507]" />
        </div>
      ) : transacoes.length === 0 ? (
        <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-12 text-center">
          <ArrowLeftRight className="h-10 w-10 text-[#A1A1AA] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#FAFAFA]">Nenhuma transação encontrada</h3>
          <p className="text-sm text-[#A1A1AA] mt-1">
            {temFiltros
              ? 'Nenhum lançamento corresponde aos filtros selecionados.'
              : 'Adicione sua primeira receita ou despesa.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#27272A] bg-[#18181B] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#27272A] bg-[#121214] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Data / Hora</th>
                  <th className="px-5 py-3.5">Descrição</th>
                  <th className="px-5 py-3.5">Categoria</th>
                  <th className="px-5 py-3.5">Tipo</th>
                  <th className="px-5 py-3.5 text-right">Valor</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A] text-sm">
                {transacoes.map((t) => (
                  <tr key={t.id} className="hover:bg-[#1E1E22] transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap text-[#A1A1AA]">
                      {formatarDataHora(t.data_hora)}
                    </td>
                    <td className="px-5 py-4 font-medium text-[#FAFAFA]">
                      {t.descricao || <span className="text-[#A1A1AA] italic">Sem descrição</span>}
                    </td>
                    <td className="px-5 py-4 text-[#A1A1AA]">
                      {t.categoria ? t.categoria.nome : 'Sem categoria'}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          t.tipo === 'RECEITA'
                            ? 'bg-[#10B981]/15 text-[#10B981]'
                            : 'bg-[#EF4444]/15 text-[#EF4444]'
                        }`}
                      >
                        {t.tipo === 'RECEITA' ? 'Receita' : 'Despesa'}
                      </span>
                    </td>
                    <td
                      className={`px-5 py-4 text-right font-semibold whitespace-nowrap ${
                        t.tipo === 'RECEITA' ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {t.tipo === 'RECEITA' ? '+' : '-'} {formatarMoeda(t.valor)}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEdicao(t)}
                          className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#f28507] transition-colors"
                          title="Editar transação"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setParaRemover(t)}
                          className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#EF4444] transition-colors"
                          title="Remover transação"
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

      {/* Modal Criar / Editar Transação */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#27272A] bg-[#18181B] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-[#FAFAFA]">
                {editando ? 'Editar Transação' : 'Nova Transação'}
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
                    onClick={() => trocarTipoModal('DESPESA')}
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
                    onClick={() => trocarTipoModal('RECEITA')}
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
                <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                  Categoria (Opcional)
                </label>
                <select
                  value={idCategoria}
                  onChange={(e) => setIdCategoria(e.target.value)}
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                >
                  <option value="">Sem categoria</option>
                  {categoriasCompativeis.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={valorStr}
                    onChange={(e) => setValorStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                    Data e Hora
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={dataHoraLocal}
                    onChange={(e) => setDataHoraLocal(e.target.value)}
                    className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-sm font-medium text-[#FAFAFA]">
                    Descrição (Opcional)
                  </label>
                  <span className="text-xs text-[#A1A1AA]">{descricao.length}/60</span>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Supermercado, Aluguel..."
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                />
              </div>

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
        titulo="Remover Transação"
        descricao={`Deseja realmente excluir esta transação${
          paraRemover?.descricao ? ` ("${paraRemover.descricao}")` : ''
        } no valor de ${paraRemover ? formatarMoeda(paraRemover.valor) : ''}?`}
        carregando={removendo}
        onConfirmar={handleConfirmarRemocao}
        onCancelar={() => setParaRemover(null)}
      />
    </div>
  );
};
