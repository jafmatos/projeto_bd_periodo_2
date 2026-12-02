import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  ArrowLeftRight,
  CalendarClock,
  Tags,
  UserCircle,
  LogOut,
  Menu,
  X,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { obterIniciais } from '../lib/formatters';

const ITENS_NAVEGACAO = [
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
  { to: '/transacoes', label: 'Transações', icon: ArrowLeftRight },
  { to: '/agendamentos', label: 'Agendamentos', icon: CalendarClock },
  { to: '/categorias', label: 'Categorias', icon: Tags },
  { to: '/perfil', label: 'Perfil', icon: UserCircle },
];

export const AppLayout: React.FC = () => {
  const { usuario, logout } = useAuth();
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);

  const iniciais = obterIniciais(usuario?.nome, usuario?.email);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex">
      {/* Overlay mobile */}
      {menuMobileAberto && (
        <div
          className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          onClick={() => setMenuMobileAberto(false)}
        />
      )}

      {/* Sidebar fixa à esquerda */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-[#27272A] bg-[#121214] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          menuMobileAberto ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-[#27272A]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f28507]/15 text-[#f28507] border border-[#f28507]/30">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-[#FAFAFA] block leading-none">
                Gestão Financeira
              </span>
              <span className="text-xs text-[#A1A1AA]">Controle Pessoal</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMenuMobileAberto(false)}
            className="text-[#A1A1AA] hover:text-[#FAFAFA] lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Avatar Fictício (Apenas Visual) */}
        <div className="px-5 py-4 border-b border-[#27272A] flex items-center gap-3">
          <div
            aria-hidden="true"
            className="h-10 w-10 rounded-full bg-gradient-to-br from-[#f28507] to-[#d97706] flex items-center justify-center text-sm font-bold text-[#09090B] shrink-0 shadow-md select-none"
          >
            {iniciais}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#FAFAFA] truncate">
              {usuario?.nome || 'Usuário'}
            </p>
            <p className="text-xs text-[#A1A1AA] truncate">{usuario?.email}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {ITENS_NAVEGACAO.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuMobileAberto(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#f28507]/15 text-[#f28507] border border-[#f28507]/30'
                      : 'text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA] border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#27272A]">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#EF4444] transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Conteúdo principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#27272A] bg-[#121214]/90 backdrop-blur px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuMobileAberto(true)}
            className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-sm text-[#FAFAFA]">Gestão Financeira</span>
          <div className="h-8 w-8 rounded-full bg-[#f28507] text-[#09090B] text-xs font-bold flex items-center justify-center select-none">
            {iniciais}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
