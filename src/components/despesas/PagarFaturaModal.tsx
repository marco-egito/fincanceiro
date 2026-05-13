import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { Cartao, CartoesRepository } from '../../services/db/CartoesRepository';
import { DespesasRepository } from '../../services/db/DespesasRepository';
import { useAuth } from '../../context/AuthContext';

interface PagarFaturaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const buildInvoiceWindow = (monthRef: string, fechamento: number, vencimento: number) => {
  const [year, month] = monthRef.split('-').map(Number);
  const currentMonthStart = new Date(year, month - 1, 1);
  const nextMonthStart = new Date(year, month, 1);

  const closingDate = new Date(currentMonthStart);
  closingDate.setDate(fechamento);

  const startDate = new Date(currentMonthStart);
  startDate.setMonth(startDate.getMonth() - 1);
  startDate.setDate(fechamento + 1);

  const endDate = new Date(closingDate);
  const dueDate = new Date(nextMonthStart);
  dueDate.setDate(vencimento);

  const toIso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  return {
    startDate: toIso(startDate),
    endDate: toIso(endDate),
    dueDate: toIso(dueDate),
  };
};

export const PagarFaturaModal = ({ isOpen, onClose }: PagarFaturaModalProps) => {
  const { currentUser } = useAuth();
  const dialogRef = useDialogAccessibility(isOpen, onClose);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [selectedCartaoId, setSelectedCartaoId] = useState('');
  const [monthRef, setMonthRef] = useState(new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(false);
  const [loadingTotal, setLoadingTotal] = useState(false);
  const [totalFatura, setTotalFatura] = useState(0);
  const [valorPago, setValorPago] = useState('');

  useEffect(() => {
    if (!isOpen || !currentUser) {
      return;
    }

    const repo = new CartoesRepository(currentUser.uid);
    return repo.listenCartoes((data) => {
      setCartoes(data);
      setSelectedCartaoId((previous) => previous || data[0]?.id || '');
    });
  }, [currentUser, isOpen]);

  const selectedCartao = useMemo(
    () => cartoes.find((cartao) => cartao.id === selectedCartaoId) || null,
    [cartoes, selectedCartaoId]
  );

  useEffect(() => {
    if (!currentUser || !selectedCartao || !isOpen) {
      setTotalFatura(0);
      setValorPago('');
      return;
    }

    const { startDate, endDate } = buildInvoiceWindow(
      monthRef,
      selectedCartao.fechamento || selectedCartao.diaFechamento || 1,
      selectedCartao.vencimento || selectedCartao.diaVencimento || 1
    );

    setLoadingTotal(true);
    void new DespesasRepository(currentUser.uid)
      .getDespesasPendentesCartao(selectedCartao.id!, startDate, endDate)
      .then(({ total }) => {
        setTotalFatura(total);
        setValorPago(total > 0 ? total.toFixed(2) : '');
      })
      .catch(() => {
        toast.error('Não foi possível calcular a fatura deste período.');
        setTotalFatura(0);
        setValorPago('');
      })
      .finally(() => setLoadingTotal(false));
  }, [currentUser, isOpen, monthRef, selectedCartao]);

  if (!isOpen) {
    return null;
  }

  const invoiceWindow = selectedCartao
    ? buildInvoiceWindow(
        monthRef,
        selectedCartao.fechamento || selectedCartao.diaFechamento || 1,
        selectedCartao.vencimento || selectedCartao.diaVencimento || 1
      )
    : null;

  return (
    <div className="fixed inset-0 z-[1150] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-modal-title"
        className="relative w-full max-w-2xl rounded-[32px] bg-white p-6 shadow-2xl md:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Faturas</p>
            <h2 id="invoice-modal-title" className="mt-2 text-2xl font-black tracking-tight text-slate-800">
              Pagar fatura do cartão
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Cartão</label>
            <select
              value={selectedCartaoId}
              onChange={(event) => setSelectedCartaoId(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
            >
              {cartoes.length === 0 && <option value="">Nenhum cartão cadastrado</option>}
              {cartoes.map((cartao) => (
                <option key={cartao.id} value={cartao.id}>
                  {cartao.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Competência</label>
            <input
              type="month"
              value={monthRef}
              onChange={(event) => setMonthRef(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-700 outline-none transition-all focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
            />
          </div>
        </div>

        <div className="mt-6 rounded-[28px] border border-slate-100 bg-slate-50 p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Janela da fatura</p>
              <p className="mt-2 text-sm font-black text-slate-800">
                {invoiceWindow ? `${invoiceWindow.startDate} ate ${invoiceWindow.endDate}` : 'Selecione um cartão'}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Vencimento</p>
              <p className="mt-2 text-sm font-black text-slate-800">{invoiceWindow?.dueDate || '-'}</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total encontrado</p>
              <p className="mt-2 text-lg font-black text-slate-800">
                {loadingTotal
                  ? 'Calculando...'
                  : `R$ ${totalFatura.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Valor pago</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={valorPago}
              onChange={(event) => setValorPago(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-2xl font-black tracking-tight text-slate-800 outline-none transition-all focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
              placeholder="0,00"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!currentUser || !selectedCartao || loading || loadingTotal || totalFatura <= 0}
          onClick={() => {
            if (!currentUser || !selectedCartao || !invoiceWindow) {
              return;
            }

            setLoading(true);
            void new DespesasRepository(currentUser.uid)
              .pagarFaturaCartao(
                selectedCartao.id!,
                selectedCartao.nome,
                monthRef,
                Number(valorPago || 0),
                totalFatura,
                invoiceWindow.startDate,
                invoiceWindow.endDate
              )
              .then(() => {
                toast.success('Fatura processada com sucesso.');
                onClose();
              })
              .catch(() => {
                toast.error('Não foi possível processar o pagamento da fatura.');
              })
              .finally(() => setLoading(false));
          }}
          className="mt-8 w-full rounded-2xl bg-slate-900 py-4 text-lg font-black text-white shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? <i className="fa-solid fa-circle-notch fa-spin" /> : 'Pagar fatura agora'}
        </button>
      </div>
    </div>
  );
};
