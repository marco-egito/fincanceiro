export const AppHeader = ({
  pageTitle,
  pageSubtitle,
  darkMode,
  displayNameFallback,
  photoURLFallback,
  onToggleDarkMode,
  onOpenPalette,
}: {
  pageTitle: string;
  pageSubtitle: string;
  darkMode: boolean;
  displayNameFallback: string | null | undefined;
  photoURLFallback: string | null | undefined;
  onToggleDarkMode: () => void;
  onOpenPalette: () => void;
}) => {
  const displayName = displayNameFallback || 'Usuário';
  const avatarInitials = displayName ? displayName.substring(0, 2).toUpperCase() : '--';

  return (
    <div id="global-glass-header-container" className="z-[1050] relative mb-6">
      <header
        id="global-glass-header"
        className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 p-4 sm:p-5 lg:px-8 transition-all"
        style={{
          backgroundColor: darkMode ? 'rgba(17, 24, 39, 0.75)' : 'transparent',
        }}
      >
        {/* Título */}
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className={`text-xl sm:text-2xl lg:text-3xl font-black tracking-tight truncate ${darkMode ? 'text-white' : 'text-slate-800'}`}>
            {pageTitle}
          </h1>
          <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {pageSubtitle}
          </p>
        </div>  

        {/* Portal de filtros — preenchido por páginas filhas via portal */}
        <div
          id="header-filters-portal"
          className="flex-1 w-full max-w-2xl xl:mx-4 empty:hidden flex justify-center xl:justify-end"
        />

        {/* Perfil do usuário */}
        <div
          id="user-profile-btn"
          className={`header-user-profile flex items-center gap-3 pl-4 pr-1.5 py-1.5 rounded-xl sm:rounded-2xl border shadow-sm shrink-0 ${
            darkMode ? 'bg-slate-800/50 border-white/5' : 'bg-white border-slate-200/50'
          }`}
        >

          {/* Busca rápida (desktop) */}
          <button
            onClick={onOpenPalette}
            title="Busca rápida (Ctrl+K)"
            className={`hidden md:flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-all duration-300 group ${
              darkMode ? 'text-slate-400 hover:text-white bg-white/5 hover:bg-white/10' : 'text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200'
            }`}
          >
            <i className="fa-solid fa-search transition-transform duration-300 group-hover:scale-110 group-hover:translate-x-0.5" />
            <span>Ctrl+K</span>
          </button>

          {/* Alternância de tema */}
          <button
            onClick={onToggleDarkMode}
            title="Alternar modo escuro"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 group ${
              darkMode ? 'bg-white/5 hover:bg-white/10 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <i className={`fa-solid ${darkMode ? 'fa-sun group-hover:rotate-45' : 'fa-moon group-hover:-rotate-12'} text-sm transition-transform duration-300 group-hover:scale-110`} />
          </button>

          {/* Nome do usuário */}
          <div className="flex flex-col text-right">
            <span className={`text-xs font-black whitespace-nowrap ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              {displayName.split(' ')[0]}
            </span>
            <span className={`text-[9px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Minha conta</span>
          </div>

          {/* Avatar */}
          <div className="user-avatar w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center font-black text-sm overflow-hidden ring-2 shadow-sm shrink-0 bg-[#2A3B4E] text-white ring-[#2A3B4E]/20 transition-all duration-300 hover:scale-105 hover:ring-[#2A3B4E]/40">
            {photoURLFallback ? (
              <img src={photoURLFallback} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <span>{avatarInitials}</span>
            )}
          </div>
        </div>
      </header>
    </div>
  );
};
