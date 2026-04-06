import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export const Configuracoes = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('Profile');

  return (
    <div className="animate-fade-in space-y-6">
      <nav className="flex flex-wrap gap-2 p-1 bg-slate-100/50 rounded-xl w-fit mb-6">
        <button
          onClick={() => setActiveTab('Profile')}
          className={`tab-btn px-4 py-2 rounded-lg text-sm font-bold transition-all shadow-sm ${activeTab === 'Profile' ? 'active bg-white text-blue-700' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`}
        >
          <i className="fas fa-user-circle mr-2"></i>Perfil
        </button>
        <button
          onClick={() => setActiveTab('Financial')}
          className={`tab-btn px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'Financial' ? 'active bg-white text-blue-700 shadow-sm font-bold' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`}
        >
          <i className="fas fa-chart-line mr-2"></i>Financeiro
        </button>
        <button
          onClick={() => setActiveTab('Family')}
           className={`tab-btn px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'Family' ? 'active bg-white text-blue-700 shadow-sm font-bold' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`}
        >
          <i className="fas fa-users mr-2"></i>Família
        </button>
        <button
           onClick={() => setActiveTab('Cards')}
           className={`tab-btn px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'Cards' ? 'active bg-white text-blue-700 shadow-sm font-bold' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`}
        >
          <i className="fas fa-credit-card mr-2"></i>Cartões
        </button>
        <button
           onClick={() => setActiveTab('Notifications')}
           className={`tab-btn px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'Notifications' ? 'active bg-white text-blue-700 shadow-sm font-bold' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`}
        >
          <i className="fas fa-bell mr-2"></i>Notificações
        </button>
        <button
           onClick={() => setActiveTab('Security')}
           className={`tab-btn px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'Security' ? 'active bg-white text-blue-700 shadow-sm font-bold' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`}
        >
          <i className="fas fa-shield-alt mr-2"></i>Segurança
        </button>
      </nav>

      {/* PERFIL */}
      <div id="contentProfile" className={`tab-content space-y-6 ${activeTab === 'Profile' ? 'active block' : 'hidden'}`}>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
          <div className="flex flex-col md:flex-row items-start gap-8">
            <div className="flex flex-col items-center gap-4 min-w-[150px]">
              <div className="relative group w-32 h-32 rounded-3xl overflow-hidden shadow-lg border-4 border-white ring-1 ring-slate-100">
                <div id="profile-preview-container" className="w-full h-full bg-slate-100 flex items-center justify-center text-4xl font-black text-slate-300">
                  <span id="profile-initials-preview">{currentUser?.displayName?.substring(0,2).toUpperCase() || '--'}</span>
                </div>
                <label htmlFor="input-avatar" className="absolute inset-0 bg-black/50 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-sm">
                  <i className="fas fa-camera text-2xl"></i>
                </label>
                <input type="file" id="input-avatar" className="hidden" accept="image/*" />
              </div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Foto de Perfil</p>
            </div>

            <form id="formPerfil" className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nome Completo</label>
                <input type="text" id="profileName" defaultValue={currentUser?.displayName || ''} className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all"/>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">E-mail</label>
                <input type="email" id="profileEmail" disabled defaultValue={currentUser?.email || ''} className="w-full p-3 bg-slate-100 border-0 rounded-xl text-slate-400 font-medium cursor-not-allowed"/>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Profissão</label>
                <input type="text" id="profileProfession" className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all"/>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Telefone</label>
                <input type="tel" id="profilePhone" className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all"/>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Cidade</label>
                  <input type="text" id="profileCity" className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all"/>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Estado</label>
                  <input type="text" id="profileState" className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all"/>
                </div>
              </div>

              <div className="md:col-span-2 pt-4 flex justify-end border-t border-slate-100 mt-2">
                <button id="btn-save-profile" type="button" className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:scale-[1.02]">
                  Salvar Perfil
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* FINANCEIRO */}
      <div id="contentFinancial" className={`tab-content space-y-6 ${activeTab === 'Financial' ? 'active block' : 'hidden'}`}>
         <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-black text-slate-800 mb-6 flex items-center gap-2"><i className="fas fa-bullseye text-green-600"></i> Metas Financeiras</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Meta de Patrimônio (R$)</label>
              <input type="number" id="meta-patrimonio" className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-green-100 transition-all"/>
            </div>
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Meta de Aporte Mensal (R$)</label>
               <input type="number" id="meta-aporte-mensal" className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-green-100 transition-all"/>
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button id="btn-salvar-metas" className="px-6 py-2 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-900 transition-colors">Atualizar Metas</button>
            </div>
          </div>
         </div>
      </div>

       {/* Outras abas simplificadas para paridade visual */}
      <div id="contentFamily" className={`tab-content space-y-6 ${activeTab === 'Family' ? 'active block' : 'hidden'}`}>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
           <h3 className="text-xl font-black text-slate-800 mb-2">Núcleo Familiar</h3>
           <p className="text-slate-500 text-sm mb-6">Adicione membros e escolha o que deseja compartilhar com eles.</p>
           {/* family form */}
           <div className="text-slate-400 italic font-bold">Configurações de família...</div>
        </div>
      </div>

      <div id="contentCards" className={`tab-content space-y-6 ${activeTab === 'Cards' ? 'active block' : 'hidden'}`}>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
           <h3 className="text-xl font-black text-slate-800 mb-2">Cartões Inteligentes</h3>
           <p className="text-slate-500 text-sm mb-6">Gerencie cartões de crédito</p>
           <div className="text-slate-400 italic font-bold">Gestão de cartões...</div>
        </div>
      </div>

       <div id="contentNotifications" className={`tab-content space-y-6 ${activeTab === 'Notifications' ? 'active block' : 'hidden'}`}>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
           <h3 className="text-xl font-black text-slate-800 mb-2">Notificações</h3>
           <p className="text-slate-500 text-sm mb-6">Preferências de Alertas</p>
           <div className="text-slate-400 italic font-bold">Notificações e Avisos...</div>
        </div>
      </div>

      <div id="contentSecurity" className={`tab-content space-y-6 ${activeTab === 'Security' ? 'active block' : 'hidden'}`}>
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
           <h3 className="text-xl font-black text-slate-800 mb-2">Segurança</h3>
           <p className="text-slate-500 text-sm mb-6">Redefinir Acessos.</p>
           <button className="bg-red-500 text-white font-bold p-3 rounded-lg">Redefinir Senha</button>
        </div>
      </div>

    </div>
  );
};
