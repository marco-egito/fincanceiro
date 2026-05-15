import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { auth } from '../services/firebase';
import { ConfirmDialog } from '../components/ConfirmDialog';

const Sidebar = ({ isOpen, toggleSidebar }: { isOpen: boolean, toggleSidebar: () => void }) => {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  
  const navItems = [
    { name: 'Início', path: '/dashboard', icon: 'fa-house-chimney' },
    { name: 'Despesas', path: '/despesas', icon: 'fa-receipt' },
    { name: 'Receitas', path: '/receitas', icon: 'fa-arrow-down-up-across-line' },
    { name: 'Cartões', path: '/cartoes', icon: 'fa-credit-card' },
    { name: 'Investir', path: '/investimentos', icon: 'fa-chart-line' },
    { name: 'Ajustes', path: '/configuracoes', icon: 'fa-gear' },
  ];

  return (
    <>
      <ConfirmDialog
        open={showLogoutConfirm}
        title="Sair agora?"
        description="Sua sessao atual sera encerrada neste navegador."
        confirmLabel="Sair"
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          void auth.signOut();
        }}
      />

      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden" 
          onClick={toggleSidebar}
        />
      )}

      {/* Sidebar Content */}
      <aside className={`fixed top-0 left-0 h-full bg-[#172554] text-white w-64 z-50 transform transition-transform duration-300 ease-in-out md:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 flex items-center justify-between border-b border-blue-900">
          <h1 className="text-xl font-black tracking-tight text-white">Financeiro<span className="text-blue-400">Pro</span></h1>
          <button className="md:hidden text-white/50 hover:text-white" onClick={toggleSidebar}>
             <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <nav className="p-4 space-y-2 flex-grow">
          <div className="text-xs font-bold text-blue-300/50 uppercase tracking-widest mb-4 px-4 mt-4">Menu</div>
          
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              id={`nav-${item.path.substring(1)}`}
              className={({ isActive }) => 
                `flex items-center gap-4 px-4 py-3 rounded-2xl transition-all font-bold text-sm
                ${isActive 
                  ? 'bg-blue-600/30 text-white border border-blue-400/20 shadow-inner' 
                  : 'text-blue-100/60 hover:bg-blue-900/50 hover:text-white'}`
              }
              onClick={() => {
                if (window.innerWidth < 768) toggleSidebar();
              }}
            >
              <i className={`fa-solid ${item.icon} w-5 text-center`}></i>
              {item.name}
            </NavLink>
          ))}
        </nav>

        <div className="absolute bottom-0 w-full p-4 border-t border-blue-900">
           <button 
             onClick={() => setShowLogoutConfirm(true)}
             className="w-full flex items-center gap-4 px-4 py-3 rounded-2xl transition-all font-bold text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300"
           >
             <i className="fa-solid fa-right-from-bracket w-5 text-center"></i>
             Sair
           </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
