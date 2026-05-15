import { useEffect, useState } from 'react';
import { updateProfile } from 'firebase/auth';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../services/firebase';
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
          <div className="flex min-w-[150px] flex-col items-center gap-4">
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    return onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
      if (!snapshot.exists()) {
        return;
      }

      const data = snapshot.data();
      setMetaPatrimonio(data.metaPatrimonio?.toString() || '');
      setMetaAporteMensal(data.metaAporteMensal?.toString() || '');
    });
  }, [currentUser]);

  return (
    <div className="space-y-6">
      <div className="relative flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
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
          <div className="flex justify-end md:col-span-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (!currentUser) {
                  return;
                }

                setSaving(true);
                void updateDoc(doc(db, 'users', currentUser.uid), {
                  metaPatrimonio: Number(metaPatrimonio || 0),
                  metaAporteMensal: Number(metaAporteMensal || 0),
                })
                  .then(() => toast.success('Metas financeiras salvas.'))
                  .catch((error: unknown) => {
                    const message = error instanceof Error ? error.message : 'Erro ao salvar metas.';
                    toast.error(message);
                  })
                  .finally(() => setSaving(false));
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-6 py-2 font-bold text-white shadow-xl shadow-slate-200 transition-all hover:-translate-y-0.5 hover:bg-slate-900 disabled:opacity-50"
            >
              {saving && <i className="fas fa-spinner fa-spin" />}
              Atualizar metas
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-100 bg-slate-50 p-1 shadow-inner md:p-6">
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

  return (
    <div className="space-y-6 animate-fade-in">
      <section id="tour-config-guide" className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm lg:p-7">
        <div className="flex flex-col items-start justify-between gap-6 xl:flex-row xl:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex rounded-full bg-violet-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-violet-700">
              Guia rapido dos ajustes
            </span>
            <h2 className="mt-3 text-2xl font-black text-slate-800 lg:text-3xl">
              Centralize perfil, regras, tema e protecao dos seus dados.
            </h2>
            <p className="mt-3 text-sm text-slate-500 lg:text-base">
              Esta area reune o centro administrativo do financeiro: dados da conta, metas, familia, cartoes,
              notificacoes, tutoriais, backup e acoes sensiveis do sistema.
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 xl:max-w-3xl">
            {[
              { step: '1', title: 'Navegue por abas', text: 'Cada frente administrativa fica em uma area separada.' },
              { step: '2', title: 'Controle a experiencia', text: 'Tema e tours agora tambem fazem parte dos ajustes.' },
              { step: '3', title: 'Proteja seus dados', text: 'Backup e acoes criticas continuam concentrados aqui.' },
            ].map((item) => (
              <article key={item.step} className="rounded-[22px] border border-slate-100 bg-slate-50 p-4">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-2xl bg-slate-900 text-sm font-black text-white">
                  {item.step}
                </div>
                <h3 className="text-sm font-black text-slate-800">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <nav id="tour-config-tabs" className="mb-6 flex w-fit flex-wrap gap-2 rounded-xl bg-slate-100/50 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-white font-bold text-blue-700 shadow-sm'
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
