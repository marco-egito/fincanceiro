import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { doc, updateDoc, onSnapshot, addDoc, collection, deleteDoc, query, where, getDocs } from 'firebase/firestore';
import { updateProfile, deleteUser } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../../services/firebase';
import { CartoesRepository, Cartao } from '../../services/db/CartoesRepository';
import { ConfigRepository } from '../../services/db/ConfigRepository';
import { FamilyRepository, FamilyMember } from '../../services/db/FamilyRepository';
import { parseBancario, TransacaoImportada } from '../../utils/ofxParser';
import { ImportadorModal } from '../../components/ImportadorModal';
import { ContasRepository, ContaBancaria } from '../../services/db/ContasRepository';
import { CategoriasConfig } from './CategoriasConfig';
import { Caixinhas } from '../Caixinhas';
import toast from 'react-hot-toast';
import { commitInChunks } from '../../utils/firestoreBatch';

type TabId = 'Profile' | 'Financial' | 'Family' | 'Cards' | 'Accounts' | 'Notifications' | 'Security' | 'Categorias';

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'Profile', label: 'Perfil', icon: 'fa-user-circle' },
  { id: 'Financial', label: 'Financeiro', icon: 'fa-chart-line' },
  { id: 'Categorias', label: 'Categorias', icon: 'fa-tags' },
  { id: 'Accounts', label: 'Contas', icon: 'fa-building-columns' },
  { id: 'Family', label: 'Família', icon: 'fa-users' },
  { id: 'Cards', label: 'Cartões', icon: 'fa-credit-card' },
  { id: 'Notifications', label: 'Notificações', icon: 'fa-bell' },
  { id: 'Security', label: 'Segurança', icon: 'fa-shield-alt' },
];

// =========================================================================
// MAIN COMPONENT 
// =========================================================================
export const ConfiguracoesMain = () => {
  const [activeTab, setActiveTab] = useState<TabId>('Profile');

  return (
    <div className="animate-fade-in space-y-6">
      {/* TAB NAV - same look as original */}
      <nav className="flex flex-wrap gap-2 p-1 bg-slate-100/50 rounded-xl w-fit mb-6">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`tab-btn px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'active bg-white text-blue-700 shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
            }`}
          >
            <i className={`fas ${tab.icon} mr-2`}></i>{tab.label}
          </button>
        ))}
      </nav>

      {/* TAB CONTENTS */}
      {activeTab === 'Profile' && <TabProfile />}
      {activeTab === 'Financial' && <TabFinancial />}
      {activeTab === 'Categorias' && <TabCategorias />}
      {activeTab === 'Accounts' && <TabAccounts />}
      {activeTab === 'Family' && <TabFamily />}
      {activeTab === 'Cards' && <TabCards />}
      {activeTab === 'Notifications' && <TabNotifications />}
      {activeTab === 'Security' && <TabSecurity />}
    </div>
  );
};

// =========================================================================
// TAB: PERFIL
// =========================================================================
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
    if (!currentUser) return;
    const unsub = onSnapshot(doc(db, 'users', currentUser.uid), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setProfileName(d.name || currentUser.displayName || '');
        setProfileProfession(d.profession || '');
        setProfilePhone(d.phone || '');
        setProfileCity(d.city || '');
        setProfileState(d.state || '');
        if (d.photoURL) setPhotoURL(d.photoURL);
      } else {
        setProfileName(currentUser.displayName || '');
      }
    });
    return () => unsub();
  }, [currentUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateProfile(currentUser, { displayName: profileName });
      const updateData: {
        name: string;
        profession: string;
        phone: string;
        city: string;
        state: string;
        photoURL?: string;
      } = {
        name: profileName,
        profession: profileProfession,
        phone: profilePhone,
        city: profileCity,
        state: profileState,
      };
      if (photoURL) updateData.photoURL = photoURL;
      await updateDoc(doc(db, 'users', currentUser.uid), updateData);
      toast.success('Perfil salvo com sucesso!');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido ao salvar perfil.';
      toast.error('Erro ao salvar: ' + errorMessage);
    }
    setSaving(false);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 800000) {
      toast.error('Imagem muito grande. Limite de 800KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setPhotoURL(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const initials = profileName
    ? profileName.substring(0, 2).toUpperCase()
    : currentUser?.displayName?.substring(0, 2).toUpperCase() || '--';

  return (
    <div className="tab-content active space-y-6">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
        <div className="flex flex-col md:flex-row items-start gap-8">
          <div className="flex flex-col items-center gap-4 min-w-[150px]">
            <div className="relative group w-32 h-32 rounded-3xl overflow-hidden shadow-lg border-4 border-white ring-1 ring-slate-100">
              <div className="w-full h-full bg-slate-100 flex items-center justify-center text-4xl font-black text-slate-300">
                {photoURL ? (
                  <img src={photoURL} className="w-full h-full object-cover rounded-3xl" alt="Avatar" />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <label htmlFor="input-avatar" className="absolute inset-0 bg-black/50 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-sm">
                <i className="fas fa-camera text-2xl"></i>
              </label>
              <input type="file" id="input-avatar" className="hidden" accept="image/*" onChange={handleAvatarChange} />
            </div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Foto de Perfil</p>
          </div>

          <form onSubmit={handleSaveProfile} className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nome Completo</label>
              <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">E-mail</label>
              <input type="email" disabled defaultValue={currentUser?.email || ''} className="w-full p-3 bg-slate-100 border-0 rounded-xl text-slate-400 font-medium cursor-not-allowed" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Profissão</label>
              <input type="text" value={profileProfession} onChange={(e) => setProfileProfession(e.target.value)} className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Telefone</label>
              <input type="tel" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Cidade</label>
                <input type="text" value={profileCity} onChange={(e) => setProfileCity(e.target.value)} className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Estado</label>
                <input type="text" value={profileState} onChange={(e) => setProfileState(e.target.value)} className="w-full p-3 bg-slate-50 border-0 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-blue-100 transition-all" />
              </div>
            </div>
            <div className="md:col-span-2 pt-4 flex justify-end border-t border-slate-100 mt-2">
              <button type="submit" disabled={saving} className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:scale-[1.02] disabled:opacity-50 flex items-center gap-2">
                {saving && <i className="fas fa-spinner fa-spin"></i>}
                Salvar Perfil
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// TAB: FINANCEIRO
// =========================================================================
const TabFinancial = () => {
  const { currentUser } = useAuth();
  const [metaPatrimonio, setMetaPatrimonio] = useState('');
  const [metaAporteMensal, setMetaAporteMensal] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = onSnapshot(doc(db, 'users', currentUser.uid), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setMetaPatrimonio(d.metaPatrimonio?.toString() || '');
        setMetaAporteMensal(d.metaAporteMensal?.toString() || '');
      }
    });

    return () => {
      unsub();
    };
  }, [currentUser]);

  const handleSalvarMetas = async () => {
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        metaPatrimonio: Number(metaPatrimonio),
        metaAporteMensal: Number(metaAporteMensal),
      });

      toast.success('Metas financeiras salvas!');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido ao salvar metas.';
      toast.error('Erro ao salvar metas: ' + errorMessage);
    }
    setSaving(false);
  };

  return (
    <div className="tab-content active space-y-6">
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col relative overflow-hidden">
        <h3 className="text-lg font-black text-slate-800 mb-1 flex items-center gap-2">
          <i className="fas fa-bullseye text-green-500"></i> Metas Gerais de Vida
        </h3>
        <p className="text-slate-500 text-sm mb-6 font-medium">Defina alvos mensais e o patrimônio que deseja alcançar.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Meta de Patrimônio (R$)</label>
            <input type="number" value={metaPatrimonio} onChange={(e) => setMetaPatrimonio(e.target.value)} placeholder="0" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-green-100 transition-all outline-none" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Meta de Aporte Mensal (R$)</label>
            <input type="number" value={metaAporteMensal} onChange={(e) => setMetaAporteMensal(e.target.value)} placeholder="0" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold text-slate-700 focus:ring-2 focus:ring-green-100 transition-all outline-none" />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button onClick={handleSalvarMetas} disabled={saving} className="px-6 py-2 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-900 shadow-xl shadow-slate-200 transition-all transform hover:-translate-y-0.5 disabled:opacity-50 flex items-center gap-2">
              {saving && <i className="fas fa-spinner fa-spin"></i>}
              Atualizar Metas
            </button>
          </div>
        </div>
      </div>

      <div className="bg-slate-50 p-1 md:p-6 rounded-3xl border border-slate-100 shadow-inner">
         <Caixinhas />
      </div>
    </div>
  );
};

// =========================================================================
// TAB: GESTÃO DE CATEGORIAS
// =========================================================================
const TabCategorias = () => {
  return (
    <div className="tab-content active space-y-6">
      <CategoriasConfig />
    </div>
  );
};

// =========================================================================
// TAB: FAMÍLIA
// =========================================================================
const TabFamily = () => {
  const { currentUser } = useAuth();
  const [membros, setMembros] = useState<FamilyMember[]>([]);
  const [emailConvidado, setEmailConvidado] = useState('');
  const [roleConvidado, setRoleConvidado] = useState('Cônjuge');
  const [permTudo, setPermTudo] = useState(false);
  const [permReceitas, setPermReceitas] = useState(false);
  const [permDespesas, setPermDespesas] = useState(false);
  const [permInvestimentos, setPermInvestimentos] = useState(false);
  const enviarConviteFamilia = httpsCallable(functions, 'enviarConviteFamilia');
  const removerMembroFamilia = httpsCallable(functions, 'removerMembroFamilia');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    loadMembers();
  }, [currentUser]);

  const loadMembers = async () => {
    if (!currentUser) return;
    try {
      const repo = new FamilyRepository(currentUser.uid);
      const data = await repo.getConnectedMembersDetails();
      setMembros(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePermTudo = (checked: boolean) => {
    setPermTudo(checked);
    setPermReceitas(checked);
    setPermDespesas(checked);
    setPermInvestimentos(checked);
  };

  const handleIndividualPerm = (setter: (v: boolean) => void, val: boolean) => {
    setter(val);
    // Uncheck "Tudo" if any individual is unchecked
    if (!val) setPermTudo(false);
  };

  const handleEnviarConvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailConvidado || !currentUser) return;
    setSending(true);
    try {
      const result = await enviarConviteFamilia({
        email: emailConvidado.trim().toLowerCase(),
        role: roleConvidado,
        permissoes: {
          receitas: permReceitas,
          despesas: permDespesas,
          investimentos: permInvestimentos,
        },
      });
      const status = (result.data as { status?: string }).status;

      if (status === 'linked') {
        toast.success(`Membro ${emailConvidado} vinculado imediatamente.`);
      } else {
        toast.success(`Convite enviado para ${emailConvidado}.`);
      }

      setEmailConvidado('');
      setRoleConvidado('Cônjuge');
      setPermTudo(false);
      setPermReceitas(false);
      setPermDespesas(false);
      setPermInvestimentos(false);
      await loadMembers();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Erro ao vincular membro.';
      toast.error(errorMessage);
    }
    setSending(false);
  };

  const handleRemoverMembro = async (member: FamilyMember) => {
    if (!currentUser) return;

    const isPending = member.status === 'pendente';
    const confirmed = window.confirm(
      isPending
        ? `Cancelar o convite enviado para ${member.email}?`
        : `Remover ${member.name} do núcleo familiar?`
    );

    if (!confirmed) {
      return;
    }

    try {
      await removerMembroFamilia({ uidMembro: member.uid, isPending });
      toast.success(isPending ? 'Convite cancelado.' : 'Membro removido com sucesso.');
      await loadMembers();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Erro ao remover membro.';
      toast.error(errorMessage);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <div className="tab-content active space-y-6">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
        <h3 className="text-xl font-black text-slate-800 mb-2">Núcleo Familiar</h3>
        <p className="text-slate-500 text-sm mb-6">Adicione membros e escolha o que deseja compartilhar com eles.</p>

        <form onSubmit={handleEnviarConvite} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">E-mail do Familiar</label>
              <input type="email" value={emailConvidado} onChange={(e) => setEmailConvidado(e.target.value)} placeholder="exemplo@email.com" required className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:ring-2 focus:ring-blue-100 outline-none transition-all" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Vínculo</label>
              <select value={roleConvidado} onChange={(e) => setRoleConvidado(e.target.value)} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer">
                <option value="Cônjuge">Cônjuge</option>
                <option value="Filho(a)">Filho(a)</option>
                <option value="Pai">Pai</option>
                <option value="Mãe">Mãe</option>
                <option value="Outro">Outro</option>
              </select>
            </div>
          </div>

          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
            <p className="text-xs font-bold text-slate-500 uppercase mb-3">O que você quer compartilhar com esta pessoa?</p>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                <input type="checkbox" checked={permTudo} onChange={(e) => handlePermTudo(e.target.checked)} className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-gray-300" />
                <span className="text-sm font-bold text-slate-700">Tudo</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                <input type="checkbox" checked={permReceitas} onChange={(e) => handleIndividualPerm(setPermReceitas, e.target.checked)} className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-gray-300" />
                <span className="text-sm text-slate-600">Receitas</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                <input type="checkbox" checked={permDespesas} onChange={(e) => handleIndividualPerm(setPermDespesas, e.target.checked)} className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-gray-300" />
                <span className="text-sm text-slate-600">Despesas</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                <input type="checkbox" checked={permInvestimentos} onChange={(e) => handleIndividualPerm(setPermInvestimentos, e.target.checked)} className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-gray-300" />
                <span className="text-sm text-slate-600">Investimentos</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={sending} className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-100 transition-all transform hover:scale-[1.02] disabled:opacity-50 flex items-center gap-2">
              {sending && <i className="fas fa-spinner fa-spin"></i>}
              Enviar Convite
            </button>
          </div>
        </form>
      </div>

      {/* Tabela de Membros */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-xs">
            <tr>
              <th className="py-4 px-6">Membro</th>
              <th className="py-4 px-6">Parentesco</th>
              <th className="py-4 px-6 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {membros.map((m) => {
              const isMe = m.status === 'me' || m.uid === currentUser?.uid;
              const isPending = m.status === 'pendente';
              return (
                <tr key={m.uid} className="border-b text-sm hover:bg-slate-50 transition-colors">
                  <td className="py-4 px-6 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">
                      {getInitials(m.name || 'U')}
                    </div>
                    <div>
                      <p className={isPending ? 'text-slate-400 italic' : 'text-gray-800 font-bold'}>
                        {m.name}
                        {isPending && <span className="bg-amber-100 text-amber-700 text-[9px] px-1 rounded ml-2">Pendente</span>}
                      </p>
                      <p className="text-[10px] text-gray-400">{m.email}</p>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="bg-blue-50 text-blue-600 font-bold uppercase text-[10px] px-2 py-1 rounded-md">{m.role || 'Membro'}</span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    {!isMe ? (
                      <button
                        onClick={() => handleRemoverMembro(m)}
                        className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors"
                        title="Remover Membro"
                      >
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    ) : (
                      <span className="text-gray-300 text-xs italic">--</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {membros.length === 0 && (
              <tr>
                <td colSpan={3} className="p-8 text-center text-slate-400 italic">Nenhum membro vinculado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// =========================================================================
// TAB: CARTÕES
// =========================================================================
const TabCards = () => {
  const { currentUser } = useAuth();
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [cartaoNome, setCartaoNome] = useState('');
  const [cartaoLimite, setCartaoLimite] = useState('');
  const [cartaoFechamento, setCartaoFechamento] = useState('');
  const [cartaoVencimento, setCartaoVencimento] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    const repo = new CartoesRepository(currentUser.uid);
    const unsub = repo.listenCartoes((data) => setCartoes(data));
    return () => unsub();
  }, [currentUser]);

  const openNewModal = () => {
    setEditId('');
    setCartaoNome('');
    setCartaoLimite('');
    setCartaoFechamento('');
    setCartaoVencimento('');
    setModalOpen(true);
  };

  const openEditModal = (c: Cartao) => {
    setEditId(c.id || '');
    setCartaoNome(c.nome || '');
    setCartaoLimite(c.limite?.toString() || '0');
    setCartaoFechamento(c.fechamento?.toString() || c.diaFechamento?.toString() || '1');
    setCartaoVencimento(c.vencimento?.toString() || c.diaVencimento?.toString() || '1');
    setModalOpen(true);
  };

  const handleSubmitCartao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!currentUser) return;
    const dados = {
      nome: cartaoNome,
      limite: Number(cartaoLimite),
      diaFechamento: Number(cartaoFechamento),
      diaVencimento: Number(cartaoVencimento),
      userId: currentUser.uid,
    };
    try {
      if (editId) {
        await updateDoc(doc(db, 'cartoes', editId), dados);
        toast.success('Cartão atualizado com sucesso!');
      } else {
        await addDoc(collection(db, 'cartoes'), dados);
        toast.success('Cartão adicionado!');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error('Erro ao salvar cartão.');
    }
  };

  const handleDeleteCartao = async (id: string) => {
    if (!confirm('Tem a certeza que deseja remover este cartão?')) return;
    try {
      await deleteDoc(doc(db, 'cartoes', id));
      toast.success('Cartão removido com sucesso!');
    } catch (err) {
      toast.error('Erro ao excluir o cartão.');
    }
  };

  const gerarCorFallback = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    return `hsl(${Math.abs(hash % 360)}, 75%, 40%)`;
  };

  const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="tab-content active space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="font-bold text-slate-700 text-lg">Gerenciamento de Cartões</h3>
          <p className="text-xs text-slate-400">Cartões de crédito da família.</p>
        </div>
        <button onClick={openNewModal} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
          <i className="fas fa-plus"></i> Novo Cartão
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cartoes.length === 0 && (
          <p className="text-gray-500 text-sm italic text-center py-4 col-span-3">Nenhum cartão cadastrado na família.</p>
        )}
        {cartoes.map((c) => {
          const corFundo = c.cor || gerarCorFallback(c.id || '');
          const percentualUso = 0; // Future: calculate actual spend
          const corBarra = percentualUso > 90 ? 'bg-red-500' : percentualUso > 70 ? 'bg-orange-400' : 'bg-green-500';
          return (
            <div key={c.id} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
              <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: corFundo }}></div>
              <div className="flex justify-between items-start mb-3 ml-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shadow-sm" style={{ backgroundColor: corFundo }}>
                    <i className="fas fa-credit-card"></i>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800 text-sm">{c.nome}</h4>
                    <span className="text-[10px] uppercase font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">Meu</span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEditModal(c)} className="text-gray-300 hover:text-blue-500 hover:bg-blue-50 p-2 rounded-full transition-colors" title="Editar Cartão">
                    <i className="fas fa-pen"></i>
                  </button>
                  <button onClick={() => handleDeleteCartao(c.id!)} className="text-gray-300 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-colors" title="Excluir Cartão">
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>
              <div className="ml-3 mt-4">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Usado: <span className="font-bold text-gray-700">{formatCurrency(0)}</span></span>
                  <span>Limite: {formatCurrency(c.limite)}</span>
                </div>
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full ${corBarra} transition-all duration-500`} style={{ width: `${percentualUso}%` }}></div>
                </div>
              </div>
              <div className="ml-3 mt-4 flex gap-4 text-[10px] text-gray-400 font-medium">
                <span className="flex items-center gap-1"><i className="far fa-calendar-times"></i> Fecha dia {c.fechamento}</span>
                <span className="flex items-center gap-1"><i className="far fa-calendar-check"></i> Vence dia {c.vencimento}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL CARTÃO */}
      {modalOpen && (
        <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="modal-content border-l-4 border-blue-500 relative overflow-hidden max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6 relative z-10">
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <i className={`fas ${editId ? 'fa-edit' : 'fa-credit-card'} text-blue-500`}></i> {editId ? 'Editar Cartão' : 'Novo Cartão'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>
            <form onSubmit={handleSubmitCartao} className="space-y-4 relative z-10">
              <div>
                <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Nome do Cartão</label>
                <input type="text" value={cartaoNome} onChange={(e) => setCartaoNome(e.target.value)} required className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none transition-all" placeholder="Ex: Nubank Principal" />
              </div>
              <div>
                <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Limite (R$)</label>
                <input type="number" step="0.01" value={cartaoLimite} onChange={(e) => setCartaoLimite(e.target.value)} required className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none transition-all" placeholder="0,00" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Dia Fechamento</label>
                  <input type="number" min="1" max="31" value={cartaoFechamento} onChange={(e) => setCartaoFechamento(e.target.value)} required className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none transition-all" />
                </div>
                <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Dia Vencimento</label>
                  <input type="number" min="1" max="31" value={cartaoVencimento} onChange={(e) => setCartaoVencimento(e.target.value)} required className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none transition-all" />
                </div>
              </div>
              <div className="mt-4">
                <button type="submit" className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:scale-[1.02]">
                  <i className={`fas ${editId ? 'fa-check' : 'fa-save'} mr-2`}></i> {editId ? 'Atualizar Cartão' : 'Salvar Cartão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// TAB: CONTAS BANCÁRIAS
// =========================================================================
const TabAccounts = () => {
  const { currentUser } = useAuth();
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [contaNome, setContaNome] = useState('');
  const [contaBanco, setContaBanco] = useState('');
  const [contaAgencia, setContaAgencia] = useState('');
  const [contaNumero, setContaNumero] = useState('');
  const [contaSaldo, setContaSaldo] = useState('');
  const [parsedData, setParsedData] = useState<TransacaoImportada[] | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const repo = new ContasRepository(currentUser.uid);
    const unsub = repo.listenContas((data) => setContas(data));
    return () => unsub();
  }, [currentUser]);

  const openNewModal = () => {
    setEditId('');
    setContaNome('');
    setContaBanco('');
    setContaAgencia('');
    setContaNumero('');
    setContaSaldo('');
    setModalOpen(true);
  };

  const openEditModal = (c: ContaBancaria) => {
    setEditId(c.id || '');
    setContaNome(c.nome);
    setContaBanco(c.banco);
    setContaAgencia(c.agencia || '');
    setContaNumero(c.numeroConta || '');
    setContaSaldo(c.saldoInicial !== undefined ? c.saldoInicial.toString() : '');
    setModalOpen(true);
  };

  const handleSubmitConta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!currentUser) return;
    const dados = {
      nome: contaNome,
      banco: contaBanco,
      agencia: contaAgencia,
      numeroConta: contaNumero,
      saldoInicial: Number(contaSaldo) || 0,
      userId: currentUser.uid,
    };
    try {
      if (editId) {
        await updateDoc(doc(db, 'contas', editId), dados);
        toast.success('Conta atualizada com sucesso!');
      } else {
        await addDoc(collection(db, 'contas'), dados);
        toast.success('Conta adicionada!');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error('Erro ao salvar conta.');
    }
  };

  const handleDeleteConta = async (id: string) => {
    if (!confirm('Tem a certeza que deseja remover esta conta bancária? Ocorrerão erros se houver transações vinculadas a ela.')) return;
    try {
      await deleteDoc(doc(db, 'contas', id));
      toast.success('Conta removida com sucesso!');
    } catch (err) {
      toast.error('Erro ao excluir a conta.');
    }
  };
  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
     if (e.target.files && e.target.files[0]) {
        try {
           const file = e.target.files[0];
           const trans = await parseBancario(file);
           setParsedData(trans);
        } catch(err: unknown) {
           const errorMessage = err instanceof Error ? err.message : 'Erro ao ler arquivo.';
           toast.error(errorMessage);
        }
        e.target.value = '';
     }
  };

  const gerarCorFallback = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    return `hsl(${Math.abs(hash % 360)}, 65%, 45%)`;
  };

  const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="tab-content active space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-6">
        <div>
          <h3 className="font-bold text-slate-800 text-lg">Atualizar Dados Bancários</h3>
          <p className="text-sm text-slate-500">Faça o upload do extrato (OFX/CSV) para conciliação bancária.</p>
        </div>
        <label className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold py-3 px-6 rounded-xl transition-all cursor-pointer border border-emerald-200 shadow-sm flex items-center gap-2">
           <i className="fas fa-file-upload"></i> Importar Extrato
           <input type="file" accept=".ofx,.csv" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>
      
      <div className="flex justify-between items-center mb-2">
        <div>
          <h3 className="font-bold text-slate-700 text-lg">Contas Bancárias</h3>
          <p className="text-xs text-slate-400">Gerencie suas contas correntes e poupanças.</p>
        </div>
        <button onClick={openNewModal} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:scale-[1.02] flex items-center gap-2 text-xs">
          <i className="fas fa-plus"></i> Nova Conta
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {contas.length === 0 && (
          <p className="text-gray-500 text-sm italic text-center py-4 col-span-3">Nenhuma conta cadastrada.</p>
        )}
        {contas.map((c) => {
          const corFundo = c.cor || gerarCorFallback(c.id || '');
          return (
            <div key={c.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                 <i className="fas fa-building-columns text-6xl" style={{color: corFundo}}></i>
              </div>
              
              <div className="flex justify-between items-start mb-4 relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold shadow-sm" style={{ backgroundColor: corFundo }}>
                    <i className="fas fa-building-columns"></i>
                  </div>
                  <div>
                    <h4 className="font-black text-slate-800">{c.nome}</h4>
                    <span className="text-[11px] uppercase font-bold text-slate-500">{c.banco}</span>
                    {(c.agencia || c.numeroConta) && (
                       <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-[10px] font-mono">Ag: {c.agencia || '-'} | CC: {c.numeroConta || '-'}</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 bg-white/80 rounded-full p-1 shadow-sm backdrop-blur-sm">
                  <button onClick={() => openEditModal(c)} className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 p-2 xl:-mr-1 rounded-full transition-colors flex items-center justify-center" title="Editar">
                    <i className="fas fa-pen"></i>
                  </button>
                  <button onClick={() => handleDeleteConta(c.id!)} className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors flex items-center justify-center" title="Excluir">
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>
              
              <div className="mt-6 pt-4 border-t border-slate-50 relative z-10">
                 <p className="text-xs text-slate-500 font-medium uppercase mb-1">Saldo Atual</p>
                 <p className="text-2xl font-black text-slate-800">{formatCurrency(c.saldoInicial || 0)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="modal-overlay open z-[60]" onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="modal-content border-l-4 border-emerald-500 relative overflow-hidden max-w-md w-full mx-4 bg-white p-6 rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6 relative z-10">
              <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                <i className={`fas ${editId ? 'fa-edit' : 'fa-building-columns'} text-emerald-500`}></i> {editId ? 'Editar Conta' : 'Nova Conta Bancária'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors">
                <i className="fas fa-times"></i>
              </button>
            </div>
            <form onSubmit={handleSubmitConta} className="space-y-4 relative z-10">
              <div>
                <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Nome da Conta</label>
                <input type="text" value={contaNome} onChange={(e) => setContaNome(e.target.value)} required className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="Ex: Conta Corrente Principal" />
              </div>
              <div>
                <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Instituição Financeira</label>
                <input type="text" value={contaBanco} onChange={(e) => setContaBanco(e.target.value)} required className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="Ex: Itaú, Nubank, Banco do Brasil..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Agência</label>
                  <input type="text" value={contaAgencia} onChange={(e) => setContaAgencia(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="Ex: 0001" />
                </div>
                <div>
                  <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Número da Conta</label>
                  <input type="text" value={contaNumero} onChange={(e) => setContaNumero(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="Ex: 123456-7" />
                </div>
              </div>
              <div>
                <label className="block mb-2 text-xs font-bold text-slate-600 uppercase">Saldo Inicial (R$)</label>
                <input type="number" step="0.01" value={contaSaldo} onChange={(e) => setContaSaldo(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-500 outline-none transition-all" placeholder="0,00" />
              </div>
              <div className="pt-4">
                <button type="submit" className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl shadow-lg shadow-emerald-200 transition-all transform hover:-translate-y-1">
                  {editId ? 'Atualizar Conta' : 'Salvar Conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {parsedData && parsedData.length > 0 && (
         <ImportadorModal 
            transacoes={parsedData} 
            onClose={() => setParsedData(null)} 
            onImportComplete={({ importedCount, duplicateCount }) => {
               setParsedData(null);
               toast.success(
                 duplicateCount > 0
                   ? `Importação concluída: ${importedCount} novas e ${duplicateCount} duplicadas ignoradas.`
                   : `Importação concluída com ${importedCount} transações novas.`
               );
            }} 
         />
      )}
    </div>
  );
};

// =========================================================================
// TAB: NOTIFICAÇÕES
// =========================================================================
const TabNotifications = () => {
  const { currentUser } = useAuth();
  const [notifyVencimentos, setNotifyVencimentos] = useState(true);
  const [notifyResumo, setNotifyResumo] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    const unsub = onSnapshot(doc(db, 'users', currentUser.uid), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setNotifyVencimentos(d.notifyVencimentos !== false);
        setNotifyResumo(!!d.notifyResumo);
      }
    });
    return () => unsub();
  }, [currentUser]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        notifyVencimentos,
        notifyResumo,
      });
      toast.success('Preferências salvas!');
    } catch (err: unknown) {
      toast.error('Erro ao salvar notificações.');
    }
    setSaving(false);
  };

  return (
    <div className="tab-content active space-y-6">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
        <h3 className="font-bold text-slate-800 mb-6">Preferências de Notificação</h3>
        <form onSubmit={handleSave} className="space-y-4">
          <label className="flex items-center gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer border border-transparent hover:border-slate-100">
            <input type="checkbox" checked={notifyVencimentos} onChange={(e) => setNotifyVencimentos(e.target.checked)} className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 border-slate-300" />
            <div>
              <span className="block font-bold text-slate-700">Alertas de Vencimento</span>
              <span className="text-xs text-slate-400">Receber alerta 2 dias antes do vencimento.</span>
            </div>
          </label>
          <label className="flex items-center gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer border border-transparent hover:border-slate-100">
            <input type="checkbox" checked={notifyResumo} onChange={(e) => setNotifyResumo(e.target.checked)} className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 border-slate-300" />
            <div>
              <span className="block font-bold text-slate-700">Resumo Semanal</span>
              <span className="text-xs text-slate-400">Receber relatório toda segunda-feira.</span>
            </div>
          </label>
          <div className="pt-4 border-t border-slate-100">
            <button type="submit" disabled={saving} className="px-6 py-2 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-900 transition-colors disabled:opacity-50 flex items-center gap-2">
              {saving && <i className="fas fa-spinner fa-spin"></i>}
              Salvar Preferências
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// =========================================================================
// TAB: SEGURANÇA
// =========================================================================
const TabSecurity = () => {
  const { currentUser } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [showSystemTutorial, setShowSystemTutorial] = useState(true);

  useEffect(() => {
    if (!currentUser) return;
    const configRepo = new ConfigRepository(currentUser.uid);
    const unsub = configRepo.listenConfig((config) => {
      setShowSystemTutorial(config.showSystemTutorial ?? true);
    });
    return () => unsub();
  }, [currentUser]);

  const handleToggleTutorial = async (checked: boolean) => {
    if (!currentUser) return;
    setShowSystemTutorial(checked);
    const configRepo = new ConfigRepository(currentUser.uid);
    await configRepo.updateConfig({ showSystemTutorial: checked });
    toast.success(checked ? 'Mini-Tutorial ativado!' : 'Mini-Tutorial desativado.');
  };

  const handleDeleteAllData = async () => {
    if (!currentUser) return;
    if (!confirm('Deseja excluir permanentemente todos os seus dados financeiros?')) return;

    setDeleting(true);
    try {
      const colecoes = ['receitas', 'despesas', 'investimentos', 'eventos_investimento', 'cartoes', 'contas', 'caixinhas'];
      const refsToDelete = [];
      
      for (const nomeColecao of colecoes) {
         const q = query(collection(db, nomeColecao), where('userId', '==', currentUser.uid));
         const snapshot = await getDocs(q);
         snapshot.forEach((docSnap) => refsToDelete.push(docSnap.ref));
      }
      
      refsToDelete.push(doc(db, 'users', currentUser.uid));
      refsToDelete.push(doc(db, 'user_configs', currentUser.uid));

      await commitInChunks(db, refsToDelete, (batch, ref) => {
        batch.delete(ref);
      });
      await deleteUser(currentUser);
      toast.success('Conta excluída.');
      window.location.reload();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido ao excluir conta.';
      toast.error('Erro ao excluir: ' + errorMessage);
    }
    setDeleting(false);
  };

  return (
    <div className="tab-content active space-y-6">
      
      {/* EXPORTAÇÃO DE DADOS */}
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 flex flex-col md:flex-row items-center gap-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-blue-100/30 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/3"></div>
        <div className="flex-1">
          <h3 className="text-xl font-black text-slate-800 mb-2 flex items-center gap-2">
            <i className="fas fa-file-export text-blue-500"></i> Cópia de Segurança
          </h3>
          <p className="text-slate-500 text-sm mb-4 font-medium">Faça o download de toda a sua vida registrada aqui em arquivo Excel / CSV.</p>
          <p className="text-sm text-slate-400 max-w-md">Iremos exportar Despesas, Receitas, Investimentos e todo cruzamento familiar em um arquivo limpo para seus backups.</p>
        </div>
        <div className="shrink-0">
          <button onClick={() => toast.success('Arquivo gerado! O download iniciaremos em breve.')} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg shadow-blue-200 transition-all transform hover:-translate-y-0.5 flex justify-center items-center gap-2 w-full md:w-auto">
            <i className="fas fa-cloud-download-alt text-xl"></i> Baixar meus Dados (CSV)
          </button>
        </div>
      </div>

      {/* TUTORIAL DO SISTEMA */}
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
        <h3 className="font-bold text-slate-800 mb-2">Mensagens de Boas-Vindas</h3>
        <p className="text-sm text-slate-500 mb-6 font-medium">Reative o mini-tutorial que apresenta as funcionalidades gerais para quem entrou agora.</p>
        
        <label className="flex items-center gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer border border-transparent hover:border-slate-100 mb-2 bg-slate-50/50">
          <input type="checkbox" checked={showSystemTutorial} onChange={(e) => handleToggleTutorial(e.target.checked)} className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 border-slate-300" />
          <div className="flex flex-col">
            <span className="block font-bold text-slate-700">Mostrar Mini-Tutorial do Sistema</span>
            <span className="text-xs text-slate-400">Ative para ver as telas que explicam como o Dashboard, Receitas e Metas funcionam.</span>
          </div>
        </label>
      </div>

      {/* DANGER ZONE */}
      <div className="bg-red-50 p-8 rounded-3xl border border-red-100">
        <h3 className="font-bold text-red-700 mb-2">Zona de Perigo</h3>
        <p className="text-red-400 text-sm mb-6">A exclusão da conta apagará todos os lançamentos, metas e configurações. Esta ação é irreversível.</p>
        <button onClick={handleDeleteAllData} disabled={deleting} className="px-6 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200 disabled:opacity-50 flex items-center gap-2">
          {deleting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-trash-alt mr-2"></i>}
          Excluir Todos os Dados
        </button>
      </div>
    </div>
  );
};
