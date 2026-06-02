import { useEffect, useMemo, useState } from 'react';
import { deleteUser, User } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { functions, db } from '../../services/firebase';
import { FamilyMember, FamilyRepository } from '../../services/db/FamilyRepository';
import { Cartao, CartoesRepository } from '../../services/db/CartoesRepository';
import { ContaBancaria, ContasRepository } from '../../services/db/ContasRepository';
import { ConfigRepository } from '../../services/db/ConfigRepository';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { CardEditorModal } from '../../components/cartoes/CardEditorModal';
import { parseBancario, TransacaoImportada } from '../../utils/ofxParser';
import { ImportadorModal } from '../../components/ImportadorModal';
import { commitInChunks } from '../../utils/firestoreBatch';
import { dispatchFinanceTutorialOpen } from '../../utils/financeTutorials';
import { exportFinanceBackup, exportFinanceBackupCsv } from '../../utils/exportFinanceBackup';

const formatCurrency = (value: number) =>
  value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

export const SettingsFamilyTab = () => {
  const { currentUser } = useAuth();
  const [membros, setMembros] = useState<FamilyMember[]>([]);
  const [emailConvidado, setEmailConvidado] = useState('');
  const [roleConvidado, setRoleConvidado] = useState('Conjuge');
  const [permTudo, setPermTudo] = useState(false);
  const [permReceitas, setPermReceitas] = useState(false);
  const [permDespesas, setPermDespesas] = useState(false);
  const [permInvestimentos, setPermInvestimentos] = useState(false);
  const [sending, setSending] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<FamilyMember | null>(null);

  const enviarConviteFamilia = httpsCallable(functions, 'enviarConviteFamilia');
  const removerMembroFamilia = httpsCallable(functions, 'removerMembroFamilia');

  const loadMembers = async () => {
    if (!currentUser) {
      return;
    }

    try {
      const repo = new FamilyRepository(currentUser.uid);
      setMembros(await repo.getConnectedMembersDetails());
    } catch (error) {
      console.error(error);
      toast.error('Nao foi possivel carregar os membros da familia.');
    }
  };

  useEffect(() => {
    void loadMembers();
  }, [currentUser]);

  const handlePermTudo = (checked: boolean) => {
    setPermTudo(checked);
    setPermReceitas(checked);
    setPermDespesas(checked);
    setPermInvestimentos(checked);
  };

  const handleIndividualPerm = (
    setter: React.Dispatch<React.SetStateAction<boolean>>,
    checked: boolean
  ) => {
    setter(checked);
    if (!checked) {
      setPermTudo(false);
    }
  };

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title={memberToRemove?.status === 'pendente' ? 'Cancelar este convite?' : 'Remover este membro?'}
        description={
          memberToRemove
            ? memberToRemove.status === 'pendente'
              ? `O convite enviado para ${memberToRemove.email} sera cancelado.`
              : `${memberToRemove.name} deixara de compartilhar este ambiente financeiro.`
            : ''
        }
        confirmLabel={memberToRemove?.status === 'pendente' ? 'Cancelar convite' : 'Remover membro'}
        tone="danger"
        onClose={() => setMemberToRemove(null)}
        onConfirm={() => {
          if (!memberToRemove) {
            return;
          }

          const isPending = memberToRemove.status === 'pendente';
          const member = memberToRemove;
          setMemberToRemove(null);
          void removerMembroFamilia({ uidMembro: member.uid, isPending })
            .then(() => {
              toast.success(isPending ? 'Convite cancelado.' : 'Membro removido com sucesso.');
              return loadMembers();
            })
            .catch((error: unknown) => {
              const message = error instanceof Error ? error.message : 'Erro ao remover membro.';
              toast.error(message);
            });
        }}
      />

      <div id="tour-config-cloud" className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
          <h3 className="text-xl font-black text-slate-800">Convidar para a area familiar</h3>
          <p className="mt-2 text-sm font-medium text-slate-500">
            Escolha o vinculo e o que esta pessoa podera acompanhar no financeiro.
          </p>

          <form
            className="mt-6 space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!emailConvidado.trim()) {
                return;
              }

              setSending(true);
              void enviarConviteFamilia({
                email: emailConvidado.trim().toLowerCase(),
                role: roleConvidado,
                permissoes: {
                  receitas: permReceitas,
                  despesas: permDespesas,
                  investimentos: permInvestimentos,
                },
              })
                .then((result) => {
                  const status = (result.data as { status?: string }).status;
                  toast.success(
                    status === 'linked'
                      ? `Membro ${emailConvidado} vinculado imediatamente.`
                      : `Convite enviado para ${emailConvidado}.`
                  );
                  setEmailConvidado('');
                  setRoleConvidado('Conjuge');
                  handlePermTudo(false);
                  return loadMembers();
                })
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : 'Erro ao vincular membro.';
                  toast.error(message);
                })
                .finally(() => setSending(false));
            }}
          >
            <div className="grid gap-5 md:grid-cols-[1.5fr_0.8fr]">
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">E-mail</label>
                <input
                  type="email"
                  required
                  value={emailConvidado}
                  onChange={(event) => setEmailConvidado(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="nome@exemplo.com"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Vinculo</label>
                <select
                  value={roleConvidado}
                  onChange={(event) => setRoleConvidado(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                >
                  <option value="Conjuge">Conjuge</option>
                  <option value="Filho(a)">Filho(a)</option>
                  <option value="Pai">Pai</option>
                  <option value="Mae">Mae</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-100 bg-slate-50 p-5">
              <p className="text-xs font-black uppercase tracking-wider text-slate-500">
                O que esta pessoa pode ver?
              </p>
              <div className="mt-4 flex flex-wrap gap-4">
                {[
                  { label: 'Tudo', checked: permTudo, onChange: handlePermTudo },
                  { label: 'Receitas', checked: permReceitas, onChange: (value: boolean) => handleIndividualPerm(setPermReceitas, value) },
                  { label: 'Despesas', checked: permDespesas, onChange: (value: boolean) => handleIndividualPerm(setPermDespesas, value) },
                  { label: 'Investimentos', checked: permInvestimentos, onChange: (value: boolean) => handleIndividualPerm(setPermInvestimentos, value) },
                ].map((item) => (
                  <label key={item.label} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(event) => item.onChange(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full rounded-2xl bg-blue-600 py-4 text-lg font-black text-white shadow-lg shadow-blue-200 transition-all hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? <i className="fa-solid fa-circle-notch fa-spin" /> : 'Enviar convite'}
            </button>
          </form>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
          <h3 className="text-xl font-black text-slate-800">Membros vinculados</h3>
          <p className="mt-2 text-sm font-medium text-slate-500">
            Veja quem ja compartilha este ambiente e ajuste quando precisar.
          </p>

          <div className="mt-6 space-y-3">
            {membros.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center text-sm font-bold text-slate-400">
                Nenhum membro vinculado ainda.
              </div>
            )}

            {membros.map((member) => {
              const isMe = member.status === 'me' || member.uid === currentUser?.uid;
              const initials = (member.name || 'U')
                .split(' ')
                .map((word) => word[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <article key={member.uid} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-sm font-black text-blue-700">
                      {initials}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-slate-800">{member.name}</h4>
                        {member.status === 'pendente' && (
                          <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-700">
                            Pendente
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-400">{member.email || 'Sem e-mail informado'}</p>
                      <p className="mt-1 text-[11px] font-black uppercase tracking-wider text-slate-500">{member.role || 'Membro'}</p>
                    </div>
                  </div>

                  {!isMe ? (
                    <button
                      type="button"
                      onClick={() => setMemberToRemove(member)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <i className="fa-solid fa-trash" />
                    </button>
                  ) : (
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Voce</span>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsCardsTab = () => {
  const { currentUser } = useAuth();
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [selectedCard, setSelectedCard] = useState<Cartao | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cardToDelete, setCardToDelete] = useState<Cartao | null>(null);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const repo = new CartoesRepository(currentUser.uid);
    return repo.listenCartoes((data) => setCartoes(data));
  }, [currentUser]);

  const handleSubmit = async (payload: Omit<Cartao, 'id' | 'userId'>) => {
    if (!currentUser) {
      return;
    }

    setSaving(true);
    const repo = new CartoesRepository(currentUser.uid);

    try {
      if (selectedCard?.id) {
        await repo.updateCartao(selectedCard.id, payload);
        toast.success('Cartao atualizado com sucesso.');
      } else {
        await repo.addCartao(payload);
        toast.success('Cartao adicionado com sucesso.');
      }
      setEditorOpen(false);
      setSelectedCard(null);
    } catch (error) {
      console.error(error);
      toast.error('Nao foi possivel salvar o cartao.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(cardToDelete)}
        title="Excluir este cartao?"
        description={cardToDelete ? `O cartao "${cardToDelete.nome}" sera removido da sua configuracao.` : ''}
        confirmLabel="Excluir cartao"
        tone="danger"
        onClose={() => setCardToDelete(null)}
        onConfirm={() => {
          if (!currentUser || !cardToDelete?.id) {
            return;
          }
          const repo = new CartoesRepository(currentUser.uid);
          const card = cardToDelete;
          const cardId = card.id!;
          setCardToDelete(null);
          void repo
            .deleteCartao(cardId)
            .then(() => toast.success('Cartao removido com sucesso.'))
            .catch(() => toast.error('Nao foi possivel remover o cartao.'));
        }}
      />

      <CardEditorModal
        open={editorOpen}
        card={selectedCard}
        saving={saving}
        onClose={() => {
          setEditorOpen(false);
          setSelectedCard(null);
        }}
        onSubmit={handleSubmit}
      />

      <div id="tour-config-cards" className="flex flex-col gap-4 rounded-3xl border border-slate-100 bg-white p-8 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-xl font-black text-slate-800">Cartoes de credito da familia</h3>
          <p className="mt-2 text-sm font-medium text-slate-500">
            Cadastre os cartoes usados nas despesas para manter limite, fechamento e vencimento consistentes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedCard(null);
            setEditorOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-200 transition-all hover:-translate-y-0.5 hover:bg-blue-700"
        >
          <i className="fa-solid fa-plus" />
          Novo cartao
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {cartoes.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center text-sm font-bold text-slate-400 xl:col-span-3">
            Nenhum cartao cadastrado ainda.
          </div>
        )}

        {cartoes.map((cartao) => (
          <article key={cartao.id} className="rounded-[28px] border border-slate-100 bg-white p-5 shadow-sm">
            <div className={`rounded-[24px] bg-gradient-to-br ${cartao.cor || 'from-slate-800 to-slate-950'} p-5 text-white shadow-2xl`}>
              <div className="h-10 w-14 rounded-xl bg-white/20 shadow-inner" />
              <div className="mt-8">
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/65">Limite</p>
                <h4 className="mt-2 text-2xl font-black tracking-tight">{formatCurrency(cartao.limite || 0)}</h4>
              </div>
              <div className="mt-8 flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/65">Cartao</p>
                  <p className="mt-1 text-sm font-bold">{cartao.nome}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/65">Final</p>
                  <p className="mt-1 text-sm font-bold">**** {cartao.finalBandeira || '0000'}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Fecha</p>
                <p className="mt-1 text-sm font-black text-slate-800">Dia {cartao.fechamento || cartao.diaFechamento || 1}</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Vence</p>
                <p className="mt-1 text-sm font-black text-slate-800">Dia {cartao.vencimento || cartao.diaVencimento || 1}</p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400">{cartao.banco || 'Sem banco informado'}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCard(cartao);
                    setEditorOpen(true);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600 transition-colors hover:bg-blue-100"
                >
                  <i className="fa-solid fa-pen" />
                </button>
                <button
                  type="button"
                  onClick={() => setCardToDelete(cartao)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 transition-colors hover:bg-red-100"
                >
                  <i className="fa-solid fa-trash" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const SettingsAccountsTab = () => {
  const { currentUser } = useAuth();
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [contaNome, setContaNome] = useState('');
  const [contaBanco, setContaBanco] = useState('');
  const [contaAgencia, setContaAgencia] = useState('');
  const [contaNumero, setContaNumero] = useState('');
  const [contaSaldo, setContaSaldo] = useState('');
  const [editId, setEditId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [parsedData, setParsedData] = useState<TransacaoImportada[] | null>(null);
  const [contaToDelete, setContaToDelete] = useState<ContaBancaria | null>(null);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const repo = new ContasRepository(currentUser.uid);
    return repo.listenContas((data) => setContas(data));
  }, [currentUser]);

  const resetForm = () => {
    setEditId('');
    setContaNome('');
    setContaBanco('');
    setContaAgencia('');
    setContaNumero('');
    setContaSaldo('');
  };

  const openEdit = (conta?: ContaBancaria) => {
    if (!conta) {
      resetForm();
    } else {
      setEditId(conta.id || '');
      setContaNome(conta.nome);
      setContaBanco(conta.banco);
      setContaAgencia(conta.agencia || '');
      setContaNumero(conta.numeroConta || '');
      setContaSaldo((conta.saldoInicial || 0).toString());
    }
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(contaToDelete)}
        title="Excluir esta conta?"
        description="Se houver transacoes vinculadas a esta conta, a exclusao pode afetar o historico."
        confirmLabel="Excluir conta"
        tone="danger"
        onClose={() => setContaToDelete(null)}
        onConfirm={() => {
          if (!currentUser || !contaToDelete?.id) {
            return;
          }
          const repo = new ContasRepository(currentUser.uid);
          const conta = contaToDelete;
          const contaId = conta.id!;
          setContaToDelete(null);
          void repo
            .deleteConta(contaId)
            .then(() => toast.success('Conta removida com sucesso.'))
            .catch(() => toast.error('Nao foi possivel remover a conta.'));
        }}
      />

      {modalOpen && (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative w-full max-w-xl rounded-[32px] bg-white p-6 shadow-2xl md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Contas bancarias</p>
                <h3 className="mt-2 text-2xl font-black tracking-tight text-slate-800">
                  {editId ? 'Editar conta' : 'Nova conta'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
              >
                <i className="fa-solid fa-xmark text-lg" />
              </button>
            </div>

            <form
              className="mt-8 space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                if (!currentUser) {
                  return;
                }

                const repo = new ContasRepository(currentUser.uid);
                const payload = {
                  nome: contaNome.trim(),
                  banco: contaBanco.trim(),
                  agencia: contaAgencia.trim(),
                  numeroConta: contaNumero.trim(),
                  saldoInicial: Number(contaSaldo || 0),
                };

                void (editId ? repo.updateConta(editId, payload) : repo.addConta(payload))
                  .then(() => {
                    toast.success(editId ? 'Conta atualizada com sucesso.' : 'Conta criada com sucesso.');
                    setModalOpen(false);
                    resetForm();
                  })
                  .catch(() => toast.error('Nao foi possivel salvar a conta.'));
              }}
            >
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Nome</label>
                <input
                  type="text"
                  required
                  value={contaNome}
                  onChange={(event) => setContaNome(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Instituicao</label>
                <input
                  type="text"
                  required
                  value={contaBanco}
                  onChange={(event) => setContaBanco(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Agencia</label>
                  <input
                    type="text"
                    value={contaAgencia}
                    onChange={(event) => setContaAgencia(event.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Numero</label>
                  <input
                    type="text"
                    value={contaNumero}
                    onChange={(event) => setContaNumero(event.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Saldo inicial</label>
                <input
                  type="number"
                  step="0.01"
                  value={contaSaldo}
                  onChange={(event) => setContaSaldo(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-2xl bg-emerald-600 py-4 text-lg font-black text-white shadow-lg shadow-emerald-200 transition-all hover:-translate-y-0.5 hover:bg-emerald-700"
              >
                {editId ? 'Atualizar conta' : 'Salvar conta'}
              </button>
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
                ? `Importacao concluida: ${importedCount} novas e ${duplicateCount} duplicadas ignoradas.`
                : `Importacao concluida com ${importedCount} transacoes novas.`
            );
          }}
        />
      )}

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
          <h3 className="text-xl font-black text-slate-800">Atualizar dados bancarios</h3>
          <p className="mt-2 text-sm font-medium text-slate-500">
            Importe extratos OFX ou CSV para trazer transacoes novas com menos trabalho manual.
          </p>
          <label className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 font-black text-emerald-700 transition-colors hover:bg-emerald-100">
            <i className="fa-solid fa-file-upload" />
            Importar extrato
            <input
              type="file"
              accept=".ofx,.csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) {
                  return;
                }

                void parseBancario(file)
                  .then((result) => setParsedData(result))
                  .catch((error: unknown) => {
                    const message = error instanceof Error ? error.message : 'Erro ao ler arquivo.';
                    toast.error(message);
                  });

                event.target.value = '';
              }}
            />
          </label>
        </div>

        <div id="tour-config-accounts" className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-black text-slate-800">Contas bancarias</h3>
              <p className="mt-2 text-sm font-medium text-slate-500">Gerencie suas contas de entrada e saida.</p>
            </div>
            <button
              type="button"
              onClick={() => openEdit()}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-200 transition-all hover:-translate-y-0.5 hover:bg-blue-700"
            >
              <i className="fa-solid fa-plus" />
            </button>
          </div>

          <div className="mt-6 space-y-3">
            {contas.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center text-sm font-bold text-slate-400">
                Nenhuma conta cadastrada ainda.
              </div>
            )}

            {contas.map((conta) => (
              <article key={conta.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-black text-slate-800">{conta.nome}</h4>
                    <p className="mt-1 text-xs font-bold text-slate-400">{conta.banco}</p>
                    {(conta.agencia || conta.numeroConta) && (
                      <p className="mt-2 text-[11px] font-bold text-slate-500">
                        Ag {conta.agencia || '-'} • Conta {conta.numeroConta || '-'}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(conta)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600 transition-colors hover:bg-blue-100"
                    >
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setContaToDelete(conta)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 transition-colors hover:bg-red-100"
                    >
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                </div>
                <p className="mt-4 text-lg font-black text-slate-800">{formatCurrency(conta.saldoInicial || 0)}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsNotificationsTab = () => {
  const { currentUser } = useAuth();
  const [notifyVencimentos, setNotifyVencimentos] = useState(true);
  const [notifyResumo, setNotifyResumo] = useState(false);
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
      setNotifyVencimentos(data.notifyVencimentos !== false);
      setNotifyResumo(Boolean(data.notifyResumo));
    });
  }, [currentUser]);

  return (
    <div id="tour-config-notifications" className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
      <h3 className="text-xl font-black text-slate-800">Preferencias de notificacao</h3>
      <p className="mt-2 text-sm font-medium text-slate-500">
        Escolha se deseja receber alertas de vencimento e resumos de acompanhamento.
      </p>

      <form
        className="mt-6 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!currentUser) {
            return;
          }

          setSaving(true);
          void updateDoc(doc(db, 'users', currentUser.uid), {
            notifyVencimentos,
            notifyResumo,
          })
            .then(() => toast.success('Preferencias salvas com sucesso.'))
            .catch(() => toast.error('Nao foi possivel salvar as notificacoes.'))
            .finally(() => setSaving(false));
        }}
      >
        {[
          {
            title: 'Alertas de vencimento',
            description: 'Receber um aviso dois dias antes dos principais vencimentos.',
            checked: notifyVencimentos,
            onChange: setNotifyVencimentos,
          },
          {
            title: 'Resumo semanal',
            description: 'Receber um resumo do comportamento financeiro da semana.',
            checked: notifyResumo,
            onChange: setNotifyResumo,
          },
        ].map((item) => (
          <label key={item.title} className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(event) => item.onChange(event.target.checked)}
              className="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <div>
              <h4 className="font-black text-slate-800">{item.title}</h4>
              <p className="mt-1 text-sm font-medium text-slate-500">{item.description}</p>
            </div>
          </label>
        ))}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-slate-900 py-4 text-lg font-black text-white shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? <i className="fa-solid fa-circle-notch fa-spin" /> : 'Salvar preferencias'}
        </button>
      </form>
    </div>
  );
};

type TutorialField =
  | 'showDashboardTutorial'
  | 'showReceitasTutorial'
  | 'showDespesasTutorial'
  | 'showInvestimentosTutorial'
  | 'showCartoesTutorial'
  | 'showSettingsTutorial';

const TUTORIAL_ITEMS: {
  field: TutorialField;
  title: string;
  description: string;
  key: 'dashboard' | 'receitas' | 'despesas' | 'investimentos' | 'cartoes' | 'configuracoes';
}[] = [
  { field: 'showDashboardTutorial', title: 'Inicio', description: 'Tutorial da home operacional.', key: 'dashboard' },
  { field: 'showReceitasTutorial', title: 'Receitas', description: 'Explica busca, lancamento e historico.', key: 'receitas' },
  { field: 'showDespesasTutorial', title: 'Despesas', description: 'Explica rotina de gastos, faturas e conciliacao.', key: 'despesas' },
  { field: 'showInvestimentosTutorial', title: 'Investimentos', description: 'Explica operacoes e leitura patrimonial.', key: 'investimentos' },
  { field: 'showCartoesTutorial', title: 'Cartoes', description: 'Explica uso de limite e leitura do credito.', key: 'cartoes' },
  { field: 'showSettingsTutorial', title: 'Ajustes', description: 'Explica a central administrativa.', key: 'configuracoes' },
];

const collectDeleteRefs = async (currentUser: User) => {
  const collectionsToDelete = ['receitas', 'despesas', 'investimentos', 'eventos_investimento', 'cartoes', 'contas', 'caixinhas'];
  const refs = [];

  for (const collectionName of collectionsToDelete) {
    const snapshot = await getDocs(query(collection(db, collectionName), where('userId', '==', currentUser.uid)));
    snapshot.forEach((docSnapshot) => refs.push(docSnapshot.ref));
  }

  refs.push(doc(db, 'users', currentUser.uid));
  refs.push(doc(db, 'user_configs', currentUser.uid));
  return refs;
};

export const SettingsSecurityTab = () => {
  const { currentUser } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [tema, setTema] = useState<'light' | 'dark'>('light');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [tutorialFlags, setTutorialFlags] = useState<Record<TutorialField, boolean>>({
    showDashboardTutorial: true,
    showReceitasTutorial: true,
    showDespesasTutorial: true,
    showInvestimentosTutorial: true,
    showCartoesTutorial: true,
    showSettingsTutorial: true,
  });

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const configRepo = new ConfigRepository(currentUser.uid);
    return configRepo.listenConfig((config) => {
      setTema(config.tema ?? 'light');
      setTutorialFlags({
        showDashboardTutorial: config.showDashboardTutorial ?? config.showSystemTutorial ?? true,
        showReceitasTutorial: config.showReceitasTutorial ?? true,
        showDespesasTutorial: config.showDespesasTutorial ?? true,
        showInvestimentosTutorial: config.showInvestimentosTutorial ?? true,
        showCartoesTutorial: config.showCartoesTutorial ?? true,
        showSettingsTutorial: config.showSettingsTutorial ?? true,
      });
    });
  }, [currentUser]);

  const updateTutorialFlag = async (field: TutorialField, checked: boolean) => {
    if (!currentUser) {
      return;
    }

    setTutorialFlags((previous) => ({ ...previous, [field]: checked }));
    const configRepo = new ConfigRepository(currentUser.uid);
    const patch: Record<string, boolean> = { [field]: checked };
    if (field === 'showDashboardTutorial') {
      patch.showSystemTutorial = checked;
    }
    
    if (checked) {
      const keyMap: Record<TutorialField, string> = {
        showDashboardTutorial: 'dashboard',
        showReceitasTutorial: 'receitas',
        showDespesasTutorial: 'despesas',
        showInvestimentosTutorial: 'investimentos',
        showCartoesTutorial: 'cartoes',
        showSettingsTutorial: 'configuracoes'
      };
      localStorage.removeItem(`financeTutorialSeen:${keyMap[field]}`);
      window.dispatchEvent(new Event('finance:clear-tutorial-memory'));
    }

    await configRepo.updateConfig(patch);
    toast.success(checked ? 'Tutorial ativado para esta area.' : 'Tutorial automatico desativado para esta area.');
  };

  const exportDescription = useMemo(
    () =>
      exportingJson || exportingCsv
        ? 'Preparando seus arquivos de backup...'
        : 'Baixe tudo em um arquivo JSON unico ou gere CSVs separados por colecao para importar em outras ferramentas.',
    [exportingCsv, exportingJson]
  );

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={showDeleteConfirm}
        title="Excluir permanentemente todos os dados?"
        description="Esta acao removera lancamentos, investimentos, cartoes, contas, metas e configuracoes. Ela e irreversivel."
        confirmLabel="Excluir tudo"
        tone="danger"
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          if (!currentUser) {
            return;
          }

          setShowDeleteConfirm(false);
          setDeleting(true);
          void collectDeleteRefs(currentUser)
            .then((refs) =>
              commitInChunks(db, refs, (batch, ref) => {
                batch.delete(ref);
              })
            )
            .then(() => deleteUser(currentUser))
            .then(() => {
              toast.success('Conta excluida com sucesso.');
              window.location.reload();
            })
            .catch((error: unknown) => {
              const message = error instanceof Error ? error.message : 'Erro ao excluir conta.';
              toast.error(message);
            })
            .finally(() => setDeleting(false));
        }}
      />

      <div id="tour-config-backup" className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h3 className="text-xl font-black text-slate-800">Copia de seguranca real</h3>
            <p className="mt-3 text-sm font-medium text-slate-500">{exportDescription}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={!currentUser || exportingJson || exportingCsv}
              onClick={() => {
                if (!currentUser) {
                  return;
                }

                setExportingJson(true);
                void exportFinanceBackup(currentUser.uid)
                  .then((result) => {
                    const totalItens = Object.values(result.counts).reduce((acc, value) => acc + value, 0);
                    toast.success(`Backup JSON gerado em ${result.fileName} com ${totalItens} registros exportados.`);
                  })
                  .catch((error: unknown) => {
                    const message = error instanceof Error ? error.message : 'Nao foi possivel exportar seus dados em JSON.';
                    toast.error(message);
                  })
                  .finally(() => setExportingJson(false));
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-4 text-sm font-black text-white shadow-lg shadow-blue-200 transition-all hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <i className={`fa-solid ${exportingJson ? 'fa-circle-notch fa-spin' : 'fa-cloud-arrow-down'}`} />
              {exportingJson ? 'Gerando JSON...' : 'Baixar JSON'}
            </button>

            <button
              type="button"
              disabled={!currentUser || exportingJson || exportingCsv}
              onClick={() => {
                if (!currentUser) {
                  return;
                }

                setExportingCsv(true);
                void exportFinanceBackupCsv(currentUser.uid)
                  .then((result) => {
                    toast.success(`${result.fileNames.length} arquivos CSV gerados para o backup por colecao.`);
                  })
                  .catch((error: unknown) => {
                    const message = error instanceof Error ? error.message : 'Nao foi possivel exportar seus dados em CSV.';
                    toast.error(message);
                  })
                  .finally(() => setExportingCsv(false));
              }}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-sm font-black text-white shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <i className={`fa-solid ${exportingCsv ? 'fa-circle-notch fa-spin' : 'fa-file-csv'}`} />
              {exportingCsv ? 'Gerando CSVs...' : 'Baixar CSVs'}
            </button>
          </div>
        </div>
      </div>

      <div id="tour-config-tutorials" className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
          <h3 className="text-xl font-black text-slate-800">Experiencia visual</h3>
          <p className="mt-2 text-sm font-medium text-slate-500">Sincronize o tema do sistema com a sua conta.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              { key: 'light' as const, title: 'Modo claro', icon: 'fa-sun', description: 'Visual padrao e mais leve.' },
              { key: 'dark' as const, title: 'Modo escuro', icon: 'fa-moon', description: 'Melhor para uso noturno e foco.' },
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    return;
                  }
                  setTema(option.key);
                  document.documentElement.classList.toggle('dark', option.key === 'dark');
                  void new ConfigRepository(currentUser.uid)
                    .updateConfig({ tema: option.key })
                    .then(() => toast.success(option.key === 'dark' ? 'Modo escuro ativado.' : 'Modo claro ativado.'));
                }}
                className={`rounded-2xl border p-5 text-left transition-all ${
                  tema === option.key
                    ? option.key === 'dark'
                      ? 'border-slate-700 bg-slate-900 text-white shadow-sm'
                      : 'border-blue-200 bg-blue-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tema === option.key && option.key === 'dark' ? 'bg-white/10 text-white' : option.key === 'dark' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>
                    <i className={`fa-solid ${option.icon}`} />
                  </div>
                  <div>
                    <div className={`font-black ${tema === option.key && option.key === 'dark' ? 'text-white' : 'text-slate-800'}`}>{option.title}</div>
                    <div className={`mt-1 text-xs font-bold ${tema === option.key && option.key === 'dark' ? 'text-white/70' : 'text-slate-500'}`}>{option.description}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
          <h3 className="text-xl font-black text-slate-800">Tutoriais por pagina</h3>
          <p className="mt-2 text-sm font-medium text-slate-500">Escolha onde o sistema ainda deve abrir o tour automaticamente.</p>

          <div className="mt-6 space-y-3">
            {TUTORIAL_ITEMS.map((item) => (
              <label key={item.field} className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  checked={tutorialFlags[item.field]}
                  onChange={(event) => void updateTutorialFlag(item.field, event.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="block font-black text-slate-800">{item.title}</span>
                  <span className="text-xs font-medium text-slate-500">{item.description}</span>
                </div>
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    dispatchFinanceTutorialOpen(item.key);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-600 transition-colors hover:bg-slate-100"
                >
                  Abrir tour
                </button>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div id="tour-config-danger" className="rounded-3xl border border-red-100 bg-red-50 p-8">
        <h3 className="text-xl font-black text-red-700">Zona de perigo</h3>
        <p className="mt-2 text-sm font-medium text-red-500">
          A exclusao da conta apagara todos os lancamentos, metas e configuracoes. Esta acao e irreversivel.
        </p>
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          disabled={deleting}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-red-600 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-red-200 transition-all hover:-translate-y-0.5 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {deleting ? <i className="fa-solid fa-circle-notch fa-spin" /> : <i className="fa-solid fa-trash" />}
          Excluir todos os dados
        </button>
      </div>
    </div>
  );
};
