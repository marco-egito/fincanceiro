import { useLocation, useNavigate } from 'react-router-dom';

interface BottomBarProps {
  onMenuClick: () => void;
}

export const BottomBar = ({ onMenuClick }: BottomBarProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => location.pathname.includes(path);

  const navItems = [
    { path: '/dashboard', label: 'Início', icon: 'fa-house-chimney' },
    { path: '/receitas', label: 'Receitas', icon: 'fa-arrow-up-right-dots' },
    { path: '/despesas', label: 'Despesas', icon: 'fa-file-invoice-dollar' },
    { path: '/investimentos', label: 'Investir', icon: 'fa-chart-line' },
  ];

  return (
    <nav className="study-bottom-bar fixed bottom-4 left-4 right-4 z-[1050] md:hidden bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border border-slate-200/50 dark:border-slate-800/50 rounded-[24px] shadow-[0_12px_32px_-4px_rgba(0,0,0,0.15)] dark:shadow-[0_12px_32px_-4px_rgba(0,0,0,0.5)] transition-all duration-300">
      <div className="flex items-center justify-around px-2 py-1.5">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`relative flex flex-col items-center justify-center w-14 py-1.5 rounded-2xl transition-all duration-300 group ${
                active 
                  ? 'text-[#2A3B4E] dark:text-[#D1CCC5] bg-[#2A3B4E]/10 dark:bg-[#D1CCC5]/20' 
                  : 'text-slate-400 dark:text-slate-500 hover:text-[#2A3B4E] dark:hover:text-[#D1CCC5] hover:bg-slate-50/30 dark:hover:bg-slate-800/20'
              }`}
            >
              {/* Active indicator dot/bar */}
              {active && (
                <span className="absolute top-1 w-1.5 h-1.5 bg-[#2A3B4E] dark:bg-[#D1CCC5] rounded-full animate-pulse"></span>
              )}
              
              <div className={`text-[18px] transition-all duration-300 ${active ? 'translate-y-0.5 scale-110' : 'group-hover:scale-110'}`}>
                <i className={`fa-solid ${item.icon}`}></i>
              </div>
              <span className={`text-[9px] tracking-wide mt-1 transition-all duration-300 ${active ? 'opacity-100 font-black' : 'opacity-70 font-bold'}`}>
                {item.label}
              </span>
            </button>
          );
        })}

        {/* Extra button for settings / logout drawer */}
        <button
          onClick={onMenuClick}
          className="relative flex flex-col items-center justify-center w-14 py-1.5 rounded-2xl transition-all duration-300 text-slate-400 dark:text-slate-500 hover:text-[#2A3B4E] dark:hover:text-[#D1CCC5] hover:bg-slate-50/30 dark:hover:bg-slate-800/20 group"
        >
          <div className="text-[18px] transition-transform duration-300 group-hover:rotate-90">
            <i className="fa-solid fa-bars"></i>
          </div>
          <span className="text-[9px] font-bold tracking-wide mt-1 opacity-70">
            Menu
          </span>
        </button>
      </div>
    </nav>
  );
};
