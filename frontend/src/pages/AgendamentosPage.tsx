import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  CalendarClock,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { api, extrairMensagemErro } from '../lib/api';
import { DIAS_SEMANA, formatarMoeda } from '../lib/formatters';
import { useToast } from '../contexts/ToastContext';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  Agendamento,
  Categoria,
  FrequenciaAgendamento,
  TipoLancamento,
} from '../types';

export const AgendamentosPage: React.FC = () => {
  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [concluindoId, setConcluindoId] = useState<number | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [editando, setEditando] = useState<Agendamento | null>(null);
  const [tipo, setTipo] = useState<TipoLancamento>('DESPESA');
  const [idCategoria, setIdCategoria] = useState('');
  const [valorStr, setValorStr] = useState('');
  const [descricao, setDescricao] = useState('');
  const [frequencia, setFrequencia] = useState<FrequenciaAgendamento>('MENSAL');
  const [diaDoMes, setDiaDoMes] = useState('10');
  const [diaDaSemana, setDiaDaSemana] = useState('1');
  const [hora, setHora] = useState('09:00');
  const [salvando, setSalvando] = useState(false);

  const [paraRemover, setParaRemover] = useState<Agendamento | null>(null);
  const [removendo, setRemovendo] = useState(false);

  const { sucesso, erro } = useToast();

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const [resAg, resCat] = await Promise.all([
        api.get<{ agendamentos: Agendamento[] }>('/agendamentos'),
        api.get<{ categorias: Categoria[] }>('/categorias'),
      ]);
      setAgendamentos(resAg.data.agendamentos);
      setCategorias(resCat.data.categorias);
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao carregar agendamentos'));
    } finally {
      setCarregando(false);
    }
  }, [erro]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const abrirNovo = () => {
    setEditando(null);
    setTipo('DESPESA');
    setIdCategoria('');
    setValorStr('');
    setDescricao('');
    setFrequencia('MENSAL');
    setDiaDoMes('10');
    setDiaDaSemana('1');
    setHora('09:00');
    setModalAberto(true);
  };

  const abrirEdicao = (a: Agendamento) => {
    setEditando(a);
    setTipo(a.tipo);
    setIdCategoria(a.id_categoria !== null ? String(a.id_categoria) : '');
    setValorStr(String(a.valor));
    setDescricao(a.descricao || '');
    setFrequencia(a.frequencia);
    setDiaDoMes(String(a.dia_do_mes ?? 10));
    setDiaDaSemana(String(a.dia_da_semana ?? 1));
    setHora(a.hora);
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

    const payload: Record<string, unknown> = {
      tipo,
      id_categoria: idCategoria ? Number(idCategoria) : null,
      valor: valorNum,
      descricao: descricao.trim() || null,
      frequencia,
      hora,
      dia_da_semana: frequencia === 'SEMANAL' ? Number(diaDaSemana) : null,
      dia_do_mes: frequencia === 'MENSAL' ? Number(diaDoMes) : null,
    };

    setSalvando(true);
    try {
      if (editando) {
        await api.put(`/agendamentos/${editando.id}`, payload);
        sucesso('Agendamento atualizado com sucesso!');
      } else {
        await api.post('/agendamentos', payload);
        sucesso('Agendamento cadastrado com sucesso!');
      }
      setModalAberto(false);
      await carregar();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao salvar agendamento'));
    } finally {
      setSalvando(false);
    }
  };

  const handleConcluir = async (ag: Agendamento) => {
    setConcluindoId(ag.id);
    try {
      await api.patch(`/agendamentos/${ag.id}/concluir`);
      sucesso('Agendamento concluído e transação registrada!');
      await carregar();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Não foi possível concluir o agendamento'));
    } finally {
      setConcluindoId(null);
    }
  };

  const handleConfirmarRemocao = async () => {
    if (!paraRemover) return;
    setRemovendo(true);
    try {
      await api.delete(`/agendamentos/${paraRemover.id}`);
      sucesso('Agendamento removido com sucesso!');
      setParaRemover(null);
      await carregar();
    } catch (err) {
      erro(extrairMensagemErro(err, 'Erro ao remover agendamento'));
    } finally {
      setRemovendo(false);
    }
  };

  const categoriasCompativeis = categorias.filter((c) => c.tipo === tipo);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#FAFAFA]">Agendamentos Recorrentes</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Acompanhe seus compromissos semanais e mensais e o status de conclusão no ciclo vigente
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNovo}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#f28507] hover:bg-[#d97706] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Adicionar Agendamento
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#f28507]" />
        </div>
      ) : agendamentos.length === 0 ? (
        <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-12 text-center">
          <CalendarClock className="h-10 w-10 text-[#A1A1AA] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#FAFAFA]">Nenhum agendamento cadastrado</h3>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Configure lançamentos recorrentes semanais ou mensais para acompanhar suas contas.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#27272A] bg-[#18181B] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#27272A] bg-[#121214] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Descrição</th>
                  <th className="px-5 py-3.5">Categoria</th>
                  <th className="px-5 py-3.5">Tipo</th>
                  <th className="px-5 py-3.5">Frequência / Dia / Hora</th>
                  <th className="px-5 py-3.5">Status no Ciclo</th>
                  <th className="px-5 py-3.5 text-right">Valor Previsto</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A] text-sm">
                {agendamentos.map((ag) => {
                  const labelDia =
                    ag.frequencia === 'SEMANAL'
                      ? DIAS_SEMANA[ag.dia_da_semana ?? 0]
                      : `Dia ${ag.dia_do_mes}`;

                  const labelStatus =
                    ag.frequencia === 'SEMANAL'
                      ? ag.concluido_no_ciclo
                        ? 'Concluído nesta semana'
                        : 'Pendente nesta semana'
                      : ag.concluido_no_ciclo
                      ? 'Concluído neste mês'
                      : 'Pendente neste mês';

                  return (
                    <tr key={ag.id} className="hover:bg-[#1E1E22] transition-colors">
                      <td className="px-5 py-4 font-medium text-[#FAFAFA]">
                        {ag.descricao || <span className="text-[#A1A1AA] italic">Sem descrição</span>}
                      </td>
                      <td className="px-5 py-4 text-[#A1A1AA]">
                        {ag.categoria ? ag.categoria.nome : 'Sem categoria'}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            ag.tipo === 'RECEITA'
                              ? 'bg-[#10B981]/15 text-[#10B981]'
                              : 'bg-[#EF4444]/15 text-[#EF4444]'
                          }`}
                        >
                          {ag.tipo === 'RECEITA' ? 'Receita' : 'Despesa'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[#FAFAFA] whitespace-nowrap">
                        <span className="font-medium">
                          {ag.frequencia === 'SEMANAL' ? 'Semanal' : 'Mensal'}
                        </span>
                        <span className="text-[#A1A1AA]"> • {labelDia} às {ag.hora}</span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {ag.concluido_no_ciclo ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-2.5 py-1 text-xs font-semibold text-[#10B981]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {labelStatus}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f28507]/15 px-2.5 py-1 text-xs font-semibold text-[#f28507]">
                            <Clock className="h-3.5 w-3.5" />
                            {labelStatus}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-5 py-4 text-right font-semibold whitespace-nowrap ${
                          ag.tipo === 'RECEITA' ? 'text-[#10B981]' : 'text-[#EF4444]'
                        }`}
                      >
                        {formatarMoeda(ag.valor)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {!ag.concluido_no_ciclo && (
                            <button
                              type="button"
                              disabled={concluindoId === ag.id}
                              onClick={() => handleConcluir(ag)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1.5 text-xs font-semibold text-[#10B981] hover:bg-[#10B981]/20 transition-colors disabled:opacity-50"
                              title="Marcar como concluído e gerar transação"
                            >
                              {concluindoId === ag.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Concluir
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => abrirEdicao(ag)}
                            className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#f28507] transition-colors"
                            title="Editar agendamento"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setParaRemover(ag)}
                            className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#121214] hover:text-[#EF4444] transition-colors"
                            title="Remover agendamento"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Agendamento */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#27272A] bg-[#18181B] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-[#FAFAFA]">
                {editando ? 'Editar Agendamento' : 'Novo Agendamento'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                    Valor Previsto (R$)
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
                    Categoria (Opcional)
                  </label>
                  <select
                    value={idCategoria}
                    onChange={(e) => setIdCategoria(e.target.value)}
                    className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                  >
                    <option value="">Sem categoria</option>
                    {categoriasCompativeis.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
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
                  placeholder="Ex.: Conta de Internet, Academia..."
                  className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                  Frequência
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFrequencia('MENSAL')}
                    className={`rounded-lg border py-2 text-sm font-medium transition-colors ${
                      frequencia === 'MENSAL'
                        ? 'border-[#f28507] bg-[#f28507]/15 text-[#f28507]'
                        : 'border-[#27272A] bg-[#121214] text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Mensal
                  </button>
                  <button
                    type="button"
                    onClick={() => setFrequencia('SEMANAL')}
                    className={`rounded-lg border py-2 text-sm font-medium transition-colors ${
                      frequencia === 'SEMANAL'
                        ? 'border-[#f28507] bg-[#f28507]/15 text-[#f28507]'
                        : 'border-[#27272A] bg-[#121214] text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Semanal
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {frequencia === 'MENSAL' ? (
                  <div>
                    <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                      Dia do Mês (1 a 31)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      required
                      value={diaDoMes}
                      onChange={(e) => setDiaDoMes(e.target.value)}
                      className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                      Dia da Semana
                    </label>
                    <select
                      value={diaDaSemana}
                      onChange={(e) => setDiaDaSemana(e.target.value)}
                      className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                    >
                      {DIAS_SEMANA.map((nomeDia, idx) => (
                        <option key={idx} value={String(idx)}>
                          {nomeDia}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-[#FAFAFA] mb-1.5">
                    Horário
                  </label>
                  <input
                    type="time"
                    required
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                    className="w-full rounded-lg border border-[#27272A] bg-[#121214] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#f28507] focus:outline-none"
                  />
                </div>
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
        titulo="Remover Agendamento"
        descricao={`Tem certeza que deseja excluir este agendamento${
          paraRemover?.descricao ? ` ("${paraRemover.descricao}")` : ''
        }?`}
        carregando={removendo}
        onConfirmar={handleConfirmarRemocao}
        onCancelar={() => setParaRemover(null)}
      />
    </div>
  );
};
