import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { updateProfile } from 'firebase/auth';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../services/firebase';
import { ConfigRepository } from '../../services/db/ConfigRepository';
import { CategoriasConfig } from './CategoriasConfig';
import { Caixinhas } from '../Caixinhas';
import {
  SettingsAccountsTab,
  SettingsCardsTab,
  SettingsFamilyTab,
  SettingsNotificationsTab,
  SettingsSecurityTab,
} from './SettingsSupplementaryTabs';

type TabId = 'Profile' | 'Financial' | 'Family' | 'Cards' | 'Accounts' | 'Notifications' | 'Security' | 'Categorias';

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'Profile', label: 'Perfil', icon: 'fa-user-circle' },
  { id: 'Financial', label: 'Financeiro', icon: 'fa-chart-line' },
  { id: 'Categorias', label: 'Categorias', icon: 'fa-tags' },
  { id: 'Accounts', label: 'Contas', icon: 'fa-building-columns' },
  { id: 'Family', label: 'Familia', icon: 'fa-users' },
  { id: 'Cards', label: 'Cartoes', icon: 'fa-credit-card' },
  { id: 'Notifications', label: 'Notificacoes', icon: 'fa-bell' },
  { id: 'Security', label: 'Seguranca', icon: 'fa-shield-alt' },
];

const TabProfile = () => {
  const { currentUser } = useAuth();
  const [profileName, setProfileName] = useState('');
  const [profileProfession, setProfileProfession] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profileState, setProfileState] = useState('');
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    return onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
      if (!snapshot.exists()) {
        setProfileName(currentUser.displayName || '');
        return;
      }

      const data = snapshot.data();
      setProfileName(data.name || data.nome || currentUser.displayName || '');
      setProfileProfession(data.profession || '');
      setProfilePhone(data.phone || '');
      setProfileCity(data.city || '');
      setProfileState(data.state || '');
      setPhotoURL(data.photoURL || null);
    });
  }, [currentUser]);

  const initials = profileName ? profileName.slice(0, 2).toUpperCase() : currentUser?.displayName?.slice(0, 2).toUpperCase() || '--';

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-start gap-8 md:flex-row">
          <div id="tour-config-profile-photo" className="flex min-w-[150px] flex-col items-center gap-4">
            <div className="relative h-32 w-32 overflow-hidden rounded-3xl border-4 border-white shadow-lg ring-1 ring-slate-100">
              <div className="flex h-full w-full items-center justify-center bg-slate-100 text-4xl font-black text-slate-300">
                {photoURL ? <img src={photoURL} alt="Avatar" className="h-full w-full object-cover" /> : <span>{initials}</span>}
              </div>
              <label
                htmlFor="input-avatar"
                className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/50 text-white opacity-0 backdrop-blur-sm transition-opacity hover:opacity-100"
              >
                <i className="fas fa-camera text-2xl" />
              </label>
              <input
                id="input-avatar"
                type="file"
                className="hidden"
                accept="image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  if (file.size > 800000) {
                    toast.error('Imagem muito grande. Limite de 800KB.');
                    return;
                  }

                  const reader = new FileReader();
                  reader.onload = (loadEvent) => setPhotoURL((loadEvent.target?.result as string) || null);
                  reader.readAsDataURL(file);
                }}
              />
            </div>
            <p className="text-center text-xs font-bold uppercase tracking-widest text-slate-400">Foto de perfil</p>
          </div>

          <form
            id="tour-config-profile-form"
            className="grid w-full flex-1 grid-cols-1 gap-6 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!currentUser) {
                return;
              }

              setSaving(true);
              void updateProfile(currentUser, { displayName: profileName })
                .then(() =>
                  updateDoc(doc(db, 'users', currentUser.uid), {
                    name: profileName,
                    nome: profileName,
                    profession: profileProfession,
                    phone: profilePhone,
                    city: profileCity,
                    state: profileState,
                    ...(photoURL ? { photoURL } : {}),
                  })
                )
                .then(() => toast.success('Perfil salvo com sucesso.'))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : 'Erro ao salvar perfil.';
                  toast.error(message);
                })
                .finally(() => setSaving(false));
            }}
          >
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Nome completo</label>
              <input
                type="text"
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
                className="w-full rounded-xl bg-slate-50 p-3 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">E-mail</label>
              <input
                type="email"
                disabled
                defaultValue={currentUser?.email || ''}
                className="w-full cursor-not-allowed rounded-xl bg-slate-100 p-3 font-medium text-slate-400"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Profissao</label>
              <input
                type="text"
                value={profileProfession}
                onChange={(event) => setProfileProfession(event.target.value)}
                className="w-full rounded-xl bg-slate-50 p-3 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Telefone</label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(event) => setProfilePhone(event.target.value)}
                className="w-full rounded-xl bg-slate-50 p-3 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Cidade</label>
                <input
                  type="text"
                  value={profileCity}
                  onChange={(event) => setProfileCity(event.target.value)}
                  className="w-full rounded-xl bg-slate-50 p-3 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Estado</label>
                <input
                  type="text"
                  value={profileState}
                  onChange={(event) => setProfileState(event.target.value)}
                  className="w-full rounded-xl bg-slate-50 p-3 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
            <div className="mt-2 flex justify-end border-t border-slate-100 pt-4 md:col-span-2">
              <button
                id="tour-config-profile-save"
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-3 font-bold text-white shadow-lg shadow-blue-200 transition-all hover:scale-[1.02] hover:bg-blue-700 disabled:opacity-50"
              >
                {saving && <i className="fas fa-spinner fa-spin" />}
                Salvar perfil
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const TabFinancial = () => {
  const { currentUser } = useAuth();
  const [metaPatrimonio, setMetaPatrimonio] = useState('');
  const [metaAporteMensal, setMetaAporteMensal] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [aiInsightsFrequency, setAiInsightsFrequency] = useState<'always' | 'daily' | 'weekly' | 'never'>('daily');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const unsubUser = onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
      if (!snapshot.exists()) {
        return;
      }

      const data = snapshot.data();
      setMetaPatrimonio(data.metaPatrimonio?.toString() || '');
      setMetaAporteMensal(data.metaAporteMensal?.toString() || '');
    });

    const configRepo = new ConfigRepository(currentUser.uid);
    const unsubConfig = configRepo.listenConfig((config) => {
      setGeminiApiKey(config.geminiApiKey || '');
      setAiInsightsFrequency(config.aiInsightsFrequency || 'daily');
    });

    return () => {
      unsubUser();
      unsubConfig();
    };
  }, [currentUser]);

  return (
    <div className="space-y-6">
      <div id="tour-config-panorama" className="relative flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
        <h3 className="mb-1 flex items-center gap-2 text-lg font-black text-slate-800">
          <i className="fas fa-bullseye text-green-500" />
          Metas gerais de vida
        </h3>
        <p className="mb-6 text-sm font-medium text-slate-500">Defina alvos mensais e o patrimonio que deseja alcancar.</p>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Meta de patrimonio (R$)</label>
            <input
              type="number"
              value={metaPatrimonio}
              onChange={(event) => setMetaPatrimonio(event.target.value)}
              className="w-full rounded-xl border border-slate-100 bg-slate-50 p-4 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-green-100"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Meta de aporte mensal (R$)</label>
            <input
              type="number"
              value={metaAporteMensal}
              onChange={(event) => setMetaAporteMensal(event.target.value)}
              className="w-full rounded-xl border border-slate-100 bg-slate-50 p-4 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-green-100"
            />
          </div>

          <div className="md:col-span-2 border-t border-slate-100 pt-6 mt-2">
            <h4 className="text-sm font-black text-slate-800 mb-2 flex items-center gap-2">
              <i className="fa-solid fa-brain text-indigo-500" />
              Inteligência Artificial (Google Gemini)
            </h4>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-3">
              Insira sua chave de API para habilitar o Leitor de Recibos (OCR) e insights inteligentes
            </p>
            <input
              type="password"
              placeholder="Chave de API do Gemini (AIzaSy...)"
              value={geminiApiKey}
              onChange={(event) => setGeminiApiKey(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
            />
            
            <div className="mt-4">
              <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">
                Frequência de Atualização do Painel
              </label>
              <select
                value={aiInsightsFrequency}
                onChange={(e) => setAiInsightsFrequency(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-bold text-slate-700 outline-none transition-all focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
              >
                <option value="always">Sempre atualizar (Alto consumo de API)</option>
                <option value="daily">Atualizar 1x ao dia (Recomendado)</option>
                <option value="weekly">Atualizar 1x na semana (Econômico)</option>
                <option value="never">Desligar Insights do Dashboard</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end md:col-span-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (!currentUser) {
                  return;
                }

                setSaving(true);
                const repoConfig = new ConfigRepository(currentUser.uid);

                void Promise.all([
                  updateDoc(doc(db, 'users', currentUser.uid), {
                    metaPatrimonio: Number(metaPatrimonio || 0),
                    metaAporteMensal: Number(metaAporteMensal || 0),
                  }),
                  repoConfig.updateConfig({
                    geminiApiKey: geminiApiKey.trim(),
                    aiInsightsFrequency,
                  })
                ])
                  .then(() => toast.success('Metas e configurações atualizadas.'))
                  .catch((error: unknown) => {
                    const message = error instanceof Error ? error.message : 'Erro ao salvar metas.';
                    toast.error(message);
                  })
                  .finally(() => setSaving(false));
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-6 py-2 font-bold text-white shadow-xl shadow-slate-200 transition-all hover:-translate-y-0.5 hover:bg-slate-900 disabled:opacity-50"
            >
              {saving && <i className="fas fa-spinner fa-spin" />}
              Atualizar metas e IA
            </button>
          </div>
        </div>
      </div>

      <div id="tour-config-caixinhas" className="rounded-3xl border border-slate-100 bg-slate-50 p-1 shadow-inner md:p-6">
        <Caixinhas />
      </div>
    </div>
  );
};

const TabCategorias = () => (
  <div className="space-y-6">
    <CategoriasConfig />
  </div>
);

export const ConfiguracoesMain = () => {
  const [activeTab, setActiveTab] = useState<TabId>('Profile');

  useEffect(() => {
    const handleJoyrideStep = (e: Event) => {
      const customEvent = e as CustomEvent;
      const target = customEvent.detail?.target;
      if (!target) return;

      flushSync(() => {
        // Switch tabs BEFORE the new step is evaluated by Joyride.
        // This ensures both 'next', 'prev', and arbitrary jumps work perfectly!
        if (customEvent.detail?.type === 'step:before') {
          if (target.includes('tabs') || target.includes('profile')) setActiveTab('Profile');
          else if (target.includes('panorama') || target.includes('caixinhas') || target.includes('Financial')) setActiveTab('Financial');
          else if (target.includes('categorias') || target.includes('Categorias')) setActiveTab('Categorias');
          else if (target.includes('accounts') || target.includes('Accounts')) setActiveTab('Accounts');
          else if (target.includes('cloud') || target.includes('Family')) setActiveTab('Family');
          else if (target.includes('cards') || target.includes('Cards')) setActiveTab('Cards');
          else if (target.includes('notifications') || target.includes('Notifications')) setActiveTab('Notifications');
          else if (target.includes('backup') || target.includes('tutoriais') || target.includes('danger') || target.includes('Security')) setActiveTab('Security');
        }
      });
    };

    window.addEventListener('finance:joyride-step', handleJoyrideStep);
    return () => window.removeEventListener('finance:joyride-step', handleJoyrideStep);
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <nav id="tour-config-tabs" className="mb-6 flex w-fit flex-wrap gap-2 rounded-xl bg-slate-100/50 p-1" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-config-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'active bg-white font-bold text-blue-700 shadow-sm'
                : 'text-slate-500 hover:bg-white/50 hover:text-slate-700'
            }`}
          >
            <i className={`fas ${tab.icon} mr-2`} />
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'Profile' && <TabProfile />}
      {activeTab === 'Financial' && <TabFinancial />}
      {activeTab === 'Categorias' && <TabCategorias />}
      {activeTab === 'Accounts' && <SettingsAccountsTab />}
      {activeTab === 'Family' && <SettingsFamilyTab />}
      {activeTab === 'Cards' && <SettingsCardsTab />}
      {activeTab === 'Notifications' && <SettingsNotificationsTab />}
      {activeTab === 'Security' && <SettingsSecurityTab />}
    </div>
  );
};
