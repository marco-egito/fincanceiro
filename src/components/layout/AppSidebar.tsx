import { useLocation, useNavigate } from 'react-router-dom';

interface AppSidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
}

const NAV_ITEMS = [
  { path: '/dashboard',     label: 'Início',        icon: 'fa-house-chimney' },
  { path: '/receitas',      label: 'Receitas',      icon: 'fa-arrow-up-right-dots' },
  { path: '/despesas',      label: 'Despesas',      icon: 'fa-file-invoice-dollar' },
  { path: '/assinaturas',   label: 'Assinaturas',   icon: 'fa-repeat' },
  { path: '/investimentos', label: 'Investir',      icon: 'fa-chart-line' },
  { path: '/cartoes',       label: 'Cartões',       icon: 'fa-credit-card' },
  { path: '/relatorios',    label: 'Relatórios',    icon: 'fa-chart-pie' },
  { path: '/configuracoes', label: 'Ajustes',       icon: 'fa-gear' },
] as const;

export const AppSidebar = ({
  isCollapsed,
  isMobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
}: AppSidebarProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => location.pathname.includes(path) || (path === '/configuracoes' && location.pathname.includes('/admin'));

  const navRoute = (path: string) => {
    onCloseMobile();
    navigate(path);
  };

  return (
    <aside id="sidebar" className={isMobileOpen ? 'mobile-open' : ''}>
      {/* Topo: Logo */}
      <div className="flex items-center gap-3 px-3 py-4 mb-6 border-b border-[#D1CCC5] dark:border-white/5 overflow-hidden">
        <div className="w-10 h-10 bg-gradient-to-br from-[#53647A] to-[#2A3B4E] rounded-xl flex items-center justify-center shadow-lg shrink-0">
          <i className="fa-solid fa-money-bill-trend-up text-white text-lg" />
        </div>
        {!isCollapsed && (
          <div className="flex flex-col animate-fade-in shrink-0">
            <span className="text-sm font-black text-[#2A3B4E] dark:text-white leading-tight tracking-tight">Financeiro Pro</span>
            <span className="text-[9px] font-bold text-[#53647A] dark:text-[#D1CCC5] uppercase tracking-wider">Gestão Financeira</span>
          </div>
        )}
      </div>

      {/* Links de navegação */}
      <nav>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.path}
            onClick={() => navRoute(item.path)}
            className={`nav-btn ${isActive(item.path) ? 'active' : ''}`}
            title={item.label}
          >
            <i className={`fa-solid ${item.icon}`} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Rodapé: Sair + Recolher */}
      <div className="flex flex-col gap-2 pt-4 mt-auto border-t border-slate-200 dark:border-white/5">
        <button
          id="logoutBtn"
          onClick={onLogout}
          className="nav-btn"
          title="Sair da Conta"
        >
          <i className="fa-solid fa-right-from-bracket" />
          <span>Sair</span>
        </button>

        {/* Botão de recolher — visível apenas no desktop */}
        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex items-center justify-center p-2 rounded-xl text-slate-400 dark:text-white/40 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-all border border-transparent dark:border-white/5 cursor-pointer mt-2 group"
          title={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
        >
          <i className={`fa-solid ${isCollapsed ? 'fa-chevron-right group-hover:translate-x-0.5' : 'fa-chevron-left group-hover:-translate-x-0.5'} text-sm transition-transform duration-300`} />
          {!isCollapsed && <span className="text-xs font-black ml-2">Recolher Menu</span>}
        </button>
      </div>
    </aside>
  );
};
