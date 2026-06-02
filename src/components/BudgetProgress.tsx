import { BudgetProgressDatum } from '../features/dashboard/dashboardMetricsRules';

interface Props {
  budgets: BudgetProgressDatum[];
  formatBRL: (v: number) => string;
}

export const BudgetProgress = ({ budgets, formatBRL }: Props) => {
  if (!budgets || budgets.length === 0) return null;

  return (
    <div id="tour-dashboard-orcamentos" className="bg-white rounded-[24px] p-6 shadow-sm border border-slate-100">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
            <i className="fa-solid fa-bullseye text-blue-500"></i> Orçamentos e Metas
          </h3>
          <p className="text-xs font-bold text-slate-400 mt-1">Acompanhe seus limites de gastos do mês</p>
        </div>
      </div>

      <div className="space-y-6">
        {budgets.map((budget) => {
          const isDanger = budget.percentual >= 90;
          const isWarning = budget.percentual >= 70 && budget.percentual < 90;
          
          let statusText = 'Dentro do limite';
          let statusColor = 'text-emerald-500';
          if (isDanger) {
            statusText = budget.percentual >= 100 ? 'Orçamento estourado!' : 'Quase no limite!';
            statusColor = 'text-red-500';
          } else if (isWarning) {
            statusText = 'Atenção ao consumo';
            statusColor = 'text-amber-500';
          }

          const fillWidth = Math.min(budget.percentual, 100);

          return (
            <div key={budget.id} className="group">
              <div className="flex justify-between items-end mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs shadow-inner" style={{ backgroundColor: budget.corHex }}>
                    <i className={`fa-solid ${budget.icone}`}></i>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-slate-700">{budget.categoriaNome}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-slate-100 text-slate-500">
                        {budget.escopo === 'familiar' ? 'Familiar' : budget.escopo === 'individual' ? 'Individual' : 'Específico'}
                      </span>
                    </div>
                    <span className={`text-[10px] font-bold ${statusColor}`}>{statusText}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-black text-slate-800">{formatBRL(budget.gasto)}</span>
                  <span className="text-xs font-bold text-slate-400"> / {formatBRL(budget.limite)}</span>
                </div>
              </div>
              
              <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden relative">
                <div 
                  className={`h-full rounded-full transition-all duration-1000 ease-out relative ${isDanger ? 'bg-red-500' : isWarning ? 'bg-amber-400' : 'bg-emerald-400'}`}
                  style={{ width: `${fillWidth}%` }}
                >
                  {isDanger && (
                    <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
