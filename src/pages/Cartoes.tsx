import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { Cartao, CartoesRepository } from '../services/db/CartoesRepository';
import { DespesasRepository } from '../services/db/DespesasRepository';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CardEditorModal } from '../components/cartoes/CardEditorModal';
import { PagarFaturaModal } from '../components/despesas/PagarFaturaModal';

const currentMonthBounds = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const toIso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  return {
    start: toIso(start),
    end: toIso(end),
  };
};

export const Cartoes = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCard, setSelectedCard] = useState<Cartao | null>(null);
  const [cardToDelete, setCardToDelete] = useState<Cartao | null>(null);
  const [usageMap, setUsageMap] = useState<Record<string, number>>({});
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const repo = new CartoesRepository(currentUser.uid);
    return repo.listenCartoes((data) => {
      setCartoes(data);
      setLoading(false);
    });
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || cartoes.length === 0) {
      setUsageMap({});
      return;
    }

    const repo = new DespesasRepository(currentUser.uid);
    const { start, end } = currentMonthBounds();
    let cancelled = false;

    void Promise.all(
      cartoes.map(async (cartao) => {
        if (!cartao.id) {
          return [cartao.nome, 0] as const;
        }

        const result = await repo.getDespesasPendentesCartao(cartao.id, start, end);
        return [cartao.id, result.total] as const;
      })
    ).then((entries) => {
      if (cancelled) {
        return;
      }

      setUsageMap(
        entries.reduce<Record<string, number>>((acc, [cardId, total]) => {
          acc[cardId] = total;
          return acc;
        }, {})
      );
    });

    return () => {
      cancelled = true;
    };
  }, [cartoes, currentUser]);

  const totalLimite = useMemo(() => cartoes.reduce((acc, cartao) => acc + Number(cartao.limite || 0), 0), [cartoes]);
  const totalUsado = useMemo(
    () => cartoes.reduce((acc, cartao) => acc + Number(usageMap[cartao.id || ''] || 0), 0),
    [cartoes, usageMap]
  );
  const cardMaisPressionado = useMemo(
    () =>
      [...cartoes]
        .map((cartao) => ({
          ...cartao,
          uso: usageMap[cartao.id || ''] || 0,
          percentual: cartao.limite > 0 ? ((usageMap[cartao.id || ''] || 0) / cartao.limite) * 100 : 0,
        }))
        .sort((left, right) => right.percentual - left.percentual)[0],
    [cartoes, usageMap]
  );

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
        toast.success('Cartao criado com sucesso.');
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
    <div className="mx-auto max-w-7xl space-y-8 animate-in fade-in duration-500">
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

      <PagarFaturaModal isOpen={invoiceModalOpen} onClose={() => setInvoiceModalOpen(false)} />

      <section id="tour-cartoes-guide" className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm lg:p-7">
        <div className="flex flex-col items-start justify-between gap-6 xl:flex-row xl:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-slate-700">
              Guia rapido dos cartoes
            </span>
            <h2 className="mt-3 text-2xl font-black text-slate-800 lg:text-3xl">
              Transforme credito em uma mesa operacional mais clara.
            </h2>
            <p className="mt-3 text-sm text-slate-500 lg:text-base">
              Cadastre cartoes, acompanhe uso do mes e avance para as faturas com menos friccao.
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 xl:max-w-3xl">
            {[
              { step: '1', title: 'Cadastre', text: 'Crie o cartao com limite, fechamento e vencimento.' },
              { step: '2', title: 'Monitore', text: 'Veja pressao do credito e uso pendente do mes.' },
              { step: '3', title: 'Execute', text: 'Abra despesas ou pague a fatura no contexto certo.' },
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

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div id="tour-cartoes-grid" className="grid gap-6 md:grid-cols-2 xl:grid-cols-2">
          {loading ? (
            <>
              <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
              <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
            </>
          ) : cartoes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-6 py-16 text-center md:col-span-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-white shadow-sm">
                <i className="fa-solid fa-credit-card text-2xl text-slate-400" />
              </div>
              <h3 className="mt-5 text-xl font-black text-slate-800">Nenhum cartao por aqui ainda</h3>
              <p className="mx-auto mt-2 max-w-md text-sm font-medium text-slate-500">
                Cadastre seu primeiro cartao para vincular despesas, acompanhar limite e processar faturas.
              </p>
              <button
                id="tour-cartoes-new"
                type="button"
                onClick={() => {
                  setSelectedCard(null);
                  setEditorOpen(true);
                }}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-3.5 font-black text-white shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-0.5 hover:bg-slate-800"
              >
                <i className="fa-solid fa-plus" />
                Novo cartao
              </button>
            </div>
          ) : (
            cartoes.map((cartao) => {
              const usoTotal = usageMap[cartao.id || ''] || 0;
              const porcentagemUso = cartao.limite > 0 ? (usoTotal / cartao.limite) * 100 : 0;
              const colorTheme = cartao.cor || 'from-slate-700 to-slate-900';
              let barraCor = 'bg-emerald-400';
              if (porcentagemUso > 75) barraCor = 'bg-amber-400';
              if (porcentagemUso > 90) barraCor = 'bg-red-500';

              return (
                <article key={cartao.id} className="rounded-[30px] border border-slate-100 bg-white p-5 shadow-sm">
                  <div className={`rounded-[28px] bg-gradient-to-tr ${colorTheme} p-6 text-white shadow-2xl`}>
                    <div className="h-10 w-12 rounded-md border border-white/20 bg-white/15 shadow-inner" />
                    <div className="mt-8 flex items-end justify-between">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/60">Limite total</p>
                        <h3 className="mt-2 text-2xl font-black tracking-tight">
                          R$ {Number(cartao.limite).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </h3>
                      </div>
                      <i className="fa-brands fa-cc-visa text-4xl text-white/50" />
                    </div>
                    <div className="mt-8 flex items-center justify-between text-sm font-medium text-white/80">
                      <p>{cartao.banco || cartao.nome}</p>
                      <p>**** {cartao.finalBandeira || '0000'}</p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-500">Fatura pendente do mes</span>
                      <span className="text-lg font-black text-slate-800">
                        R$ {usoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${barraCor}`} style={{ width: `${Math.min(porcentagemUso, 100)}%` }} />
                    </div>
                    <div className="mt-4 flex justify-between text-xs font-bold text-slate-400">
                      <span>Fechamento: dia {cartao.fechamento || cartao.diaFechamento || 1}</span>
                      <span>Vencimento: dia {cartao.vencimento || cartao.diaVencimento || 1}</span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCard(cartao);
                        setEditorOpen(true);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-50 px-4 py-2.5 text-sm font-black text-blue-600 transition-colors hover:bg-blue-100"
                    >
                      <i className="fa-solid fa-pen" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardToDelete(cartao)}
                      className="inline-flex items-center justify-center rounded-xl bg-red-50 px-4 py-2.5 text-sm font-black text-red-600 transition-colors hover:bg-red-100"
                    >
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="space-y-6">
          <section className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-black text-slate-800">Mesa de operacoes de credito</h3>
                <p className="mt-2 text-sm font-medium text-slate-500">
                  Enxergue o contexto do mes e decida qual acao faz mais sentido agora.
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
                <i className="fa-solid fa-bolt" />
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Limite total</p>
                <p className="mt-2 text-2xl font-black text-slate-800">
                  R$ {totalLimite.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Uso pendente</p>
                <p className="mt-2 text-2xl font-black text-slate-800">
                  R$ {totalUsado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Cartao mais pressionado</p>
              <p className="mt-2 text-lg font-black text-slate-800">
                {cardMaisPressionado ? cardMaisPressionado.nome : 'Sem dados suficientes'}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-500">
                {cardMaisPressionado
                  ? `${cardMaisPressionado.percentual.toFixed(1)}% do limite usado neste mes.`
                  : 'Cadastre ou movimente cartoes para ganhar leitura aqui.'}
              </p>
            </div>

            <div className="mt-6 grid gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCard(null);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3.5 font-black text-white shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-0.5 hover:bg-slate-800"
              >
                <i className="fa-solid fa-plus" />
                Novo cartao
              </button>
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-50 px-5 py-3.5 font-black text-blue-600 transition-colors hover:bg-blue-100"
              >
                <i className="fa-solid fa-file-invoice-dollar" />
                Pagar fatura
              </button>
              <button
                type="button"
                onClick={() => navigate('/despesas')}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-50 px-5 py-3.5 font-black text-red-600 transition-colors hover:bg-red-100"
              >
                <i className="fa-solid fa-receipt" />
                Abrir despesas
              </button>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
};
