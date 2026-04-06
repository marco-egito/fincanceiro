import { useAuth } from '../context/AuthContext';

const Topbar = ({ toggleSidebar }: { toggleSidebar: () => void }) => {
  const { currentUser } = useAuth();
  
  return (
    <header className="sticky top-0 z-30 bg-slate-50/80 backdrop-blur-xl border-b border-slate-200/50 w-full">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-4">
           {/* Hamburger Menu on Mobile */}
           <button 
             className="md:hidden w-12 h-12 flex items-center justify-center text-slate-800 hover:bg-slate-200 rounded-xl transition-colors shadow-sm bg-white border border-slate-200"
             onClick={toggleSidebar}
           >
              <i className="fa-solid fa-bars text-lg"></i>
           </button>
           <div className="hidden md:block">
             <h2 className="text-xl font-bold text-slate-800 tracking-tight">Bem-vindo(a) de volta!</h2>
             <p className="text-xs font-bold text-slate-500">Mantenha o controle do seu núcleo familiar.</p>
           </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-slate-800">{currentUser?.displayName || 'Usuário'}</p>
            <p className="text-xs text-slate-500">{currentUser?.email}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-sm shadow-blue-500/30">
            {currentUser?.displayName ? currentUser.displayName.charAt(0).toUpperCase() : 'U'}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Topbar;
