import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { FamilyMember } from '../../services/db/FamilyRepository';
import { CarteiraItem } from './investmentMetrics';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export interface AporteFormState {
  ticker: string;
  data: string;
  tipo: string;
  quantidade: string;
  valorUnitario: string;
  userId: string;
}

export interface EventoFormState {
  ticker: string;
  data: string;
  tipo: string;
  valor: string;
}

export interface VendaFormState {
  ticker: string;
  data: string;
  quantidade: string;
  valor: string;
  userId: string;
}

interface InvestmentModalsProps {
  isAporteModalOpen: boolean;
  isEventoModalOpen: boolean;
  isVendaModalOpen: boolean;
  showVendaConfirm: boolean;
  membros: FamilyMember[];
  ativosEmCarteira: string[];
  carteira: Record<string, CarteiraItem>;
  formAporte: AporteFormState;
  formEvento: EventoFormState;
  formVenda: VendaFormState;
  setFormAporte: Dispatch<SetStateAction<AporteFormState>>;
  setFormEvento: Dispatch<SetStateAction<EventoFormState>>;
  setFormVenda: Dispatch<SetStateAction<VendaFormState>>;
  onCloseAporte: () => void;
  onCloseEvento: () => void;
  onCloseVenda: () => void;
  onConfirmVendaClose: () => void;
  onAporteSubmit: (event: FormEvent) => void;
  onEventoSubmit: (event: FormEvent) => void;
  onVendaSubmit: (event: FormEvent) => void;
  onVendaConfirm: () => void;
}

export const InvestmentModals = ({
  isAporteModalOpen,
  isEventoModalOpen,
  isVendaModalOpen,
  showVendaConfirm,
  membros,
  ativosEmCarteira,
  carteira,
  formAporte,
  formEvento,
  formVenda,
  setFormAporte,
  setFormEvento,
  setFormVenda,
  onCloseAporte,
  onCloseEvento,
  onCloseVenda,
  onConfirmVendaClose,
  onAporteSubmit,
  onEventoSubmit,
  onVendaSubmit,
  onVendaConfirm,
}: InvestmentModalsProps) => (
  <>
    <ConfirmDialog
      open={showVendaConfirm}
      title="Confirmar esta venda?"
      description={`A venda de ${formVenda.quantidade || '0'} cotas de ${formVenda.ticker || 'um ativo'} vai registrar a entrada no fluxo de receitas automaticamente.`}
      confirmLabel="Confirmar venda"
      onClose={onConfirmVendaClose}
      onConfirm={onVendaConfirm}
    />

    {isAporteModalOpen && (
      <div className="modal-overlay open" onClick={(event) => { if (event.target === event.currentTarget) onCloseAporte(); }}>
        <div className="modal-content max-h-[90vh] max-w-2xl overflow-y-auto border-l-4 border-blue-500">
          <div className="sticky top-0 z-10 mb-6 flex items-center justify-between border-b border-blue-50 bg-white pb-2">
            <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-plus-circle mr-2 text-blue-500" />Novo aporte</h3>
            <button className="rounded-full bg-slate-100 p-2 text-gray-400 hover:text-gray-600" onClick={onCloseAporte}><i className="fas fa-times" /></button>
          </div>
          <form onSubmit={onAporteSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Ativo / Ticker</label>
              <input required type="text" value={formAporte.ticker} onChange={(event) => setFormAporte({ ...formAporte, ticker: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 uppercase outline-none focus:ring-2 focus:ring-blue-200" placeholder="Ex: MXRF11, VILG11" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Data</label>
              <input required type="date" value={formAporte.data} onChange={(event) => setFormAporte({ ...formAporte, data: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-200" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Tipo</label>
              <select required value={formAporte.tipo} onChange={(event) => setFormAporte({ ...formAporte, tipo: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-200">
                <option value="Ação">Acao (Renda Variavel)</option>
                <option value="BDR">BDR (Exterior)</option>
                <option value="ETF">ETF (Indice)</option>
                <option value="Renda Fixa">Renda Fixa</option>
                <option value="FII">Fundo Imobiliario (FII)</option>
                <option value="Exterior">Exterior (Stocks/REITs)</option>
                <option value="Criptomoeda">Criptomoeda</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Membro proprietario</label>
              <select required value={formAporte.userId} onChange={(event) => setFormAporte({ ...formAporte, userId: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-200">
                {membros.map((member) => <option key={member.uid} value={member.uid}>{member.name || 'Familiar'}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Quantidade (Cotas)</label>
              <input required type="number" step="0.0001" value={formAporte.quantidade} onChange={(event) => setFormAporte({ ...formAporte, quantidade: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-200" placeholder="0" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Preco unitario (R$)</label>
              <input required type="number" step="0.01" value={formAporte.valorUnitario} onChange={(event) => setFormAporte({ ...formAporte, valorUnitario: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-200" placeholder="0,00" />
            </div>
            <div className="md:col-span-2">
              <div className="mt-2 flex items-center justify-between rounded-xl border border-blue-100 bg-slate-100 p-4 shadow-inner">
                <span className="px-1 text-sm font-bold uppercase text-gray-500">Total investido</span>
                <span className="pr-1 text-2xl font-black text-blue-700">
                  R$ {((parseFloat(formAporte.quantidade) || 0) * (parseFloat(formAporte.valorUnitario) || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
            <div className="mt-4 md:col-span-2">
              <button type="submit" className="w-full rounded-xl bg-blue-600 py-4 font-bold text-white shadow-xl shadow-blue-200 transition-all hover:scale-[1.01] hover:bg-blue-700">
                <i className="fas fa-check mr-2" />Confirmar aporte
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    {isEventoModalOpen && (
      <div className="modal-overlay open" onClick={(event) => { if (event.target === event.currentTarget) onCloseEvento(); }}>
        <div className="modal-content max-w-xl border-l-4 border-green-500">
          <div className="mb-6 flex items-center justify-between border-b border-green-50 pb-2">
            <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-hand-holding-dollar mr-2 text-green-500" />Novo rendimento</h3>
            <button className="rounded-full bg-slate-100 p-2 text-gray-400 hover:text-gray-600" onClick={onCloseEvento}><i className="fas fa-times" /></button>
          </div>
          <form onSubmit={onEventoSubmit} className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Ativo / Emitente</label>
              <select required value={formEvento.ticker} onChange={(event) => setFormEvento({ ...formEvento, ticker: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-4 outline-none focus:ring-2 focus:ring-green-300">
                <option value="">Selecione o fundo/acao pagador...</option>
                {ativosEmCarteira.map((ticker) => <option key={ticker} value={ticker}>{ticker}</option>)}
              </select>
              {ativosEmCarteira.length === 0 && <p className="mt-1 text-[10px] font-bold text-red-500">Voce nao possui ativos na carteira para receber proventos.</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Data deposito</label>
                <input required type="date" value={formEvento.data} onChange={(event) => setFormEvento({ ...formEvento, data: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-4 outline-none focus:ring-2 focus:ring-green-300" />
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Tipo categoria</label>
                <select required value={formEvento.tipo} onChange={(event) => setFormEvento({ ...formEvento, tipo: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-4 outline-none focus:ring-2 focus:ring-green-300">
                  <option value="dividendos">Dividendos</option>
                  <option value="jcp">Juros s. Capital (JCP)</option>
                  <option value="rendimento">Rendimento geral</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-emerald-800 text-gray-700">Valor liquido recebido (R$)</label>
              <input required type="number" step="0.01" value={formEvento.valor} onChange={(event) => setFormEvento({ ...formEvento, valor: event.target.value })} className="w-full rounded-xl border-2 border-emerald-100 bg-emerald-50 p-5 text-2xl font-black text-emerald-600 outline-none focus:ring-2 focus:ring-emerald-400" placeholder="0,00" />
            </div>
            <button type="submit" className="mt-6 w-full rounded-xl bg-green-600 py-4 font-bold text-white shadow-xl shadow-green-200 transition-all hover:scale-[1.01] hover:bg-green-700">
              <i className="fas fa-check mr-2" />Receber provento
            </button>
          </form>
        </div>
      </div>
    )}

    {isVendaModalOpen && (
      <div className="modal-overlay open" onClick={(event) => { if (event.target === event.currentTarget) onCloseVenda(); }}>
        <div className="modal-content max-w-2xl border-l-4 border-red-500">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-money-bill-wave mr-2 text-red-500" />Nova venda / resgate</h3>
            <button className="rounded-full bg-slate-100 p-2 text-gray-400 hover:text-gray-600" onClick={onCloseVenda}><i className="fas fa-times" /></button>
          </div>

          <div className="mb-6 flex items-start gap-4 rounded-xl border border-red-100 bg-red-50 p-4 shadow-inner">
            <i className="fa-solid fa-triangle-exclamation mt-1 text-xl text-red-500" />
            <p className="text-xs font-medium text-red-700">
              Lançar uma venda vai reduzir ou zerar a sua posição no ativo e lançar automaticamente a receita liquida no fluxo geral.
            </p>
          </div>

          <form onSubmit={onVendaSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Ativo para venda</label>
              <select required value={formVenda.ticker} onChange={(event) => setFormVenda({ ...formVenda, ticker: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-red-200">
                <option value="">Selecione ativo que voce tem em custodia...</option>
                {ativosEmCarteira.map((ticker) => <option key={ticker} value={ticker}>{ticker}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Data da liquidacao</label>
              <input required type="date" value={formVenda.data} onChange={(event) => setFormVenda({ ...formVenda, data: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-red-200" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-gray-700">Proprietario da venda</label>
              <select required value={formVenda.userId} onChange={(event) => setFormVenda({ ...formVenda, userId: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-red-200">
                {membros.map((member) => <option key={member.uid} value={member.uid}>{member.name || 'Familiar'}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-slate-700">Quantidade liquidada</label>
              <input required type="number" step="0.0001" value={formVenda.quantidade} onChange={(event) => setFormVenda({ ...formVenda, quantidade: event.target.value })} className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-red-200" placeholder="0" />
              {formVenda.ticker && carteira[formVenda.ticker] && (
                <p className="mt-1 text-[10px] font-bold text-slate-400">Maximo disponivel: {carteira[formVenda.ticker].qtd}</p>
              )}
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase text-slate-700">Valor bruto recebido (R$)</label>
              <input required type="number" step="0.01" value={formVenda.valor} onChange={(event) => setFormVenda({ ...formVenda, valor: event.target.value })} className="w-full rounded-xl border-2 border-emerald-100 bg-emerald-50 p-3 font-bold shadow-sm outline-none focus:ring-2 focus:ring-emerald-300" placeholder="0,00" />
            </div>
            <div className="mt-4 md:col-span-2">
              <button type="submit" className="w-full rounded-xl bg-red-600 py-4 font-bold text-white shadow-xl shadow-red-200 transition-all hover:scale-[1.01] hover:bg-red-700">
                <i className="fas fa-donate mr-2" />Confirmar venda e injetar capital
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
  </>
);
