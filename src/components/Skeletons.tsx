export const TableSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div
    className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden animate-pulse"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <span className="sr-only">Carregando tabela</span>
    <div className="w-full h-12 bg-slate-50 border-b border-slate-100" aria-hidden="true"></div>
    <div className="divide-y divide-slate-50" aria-hidden="true">
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="flex items-center justify-between p-4 px-6 gap-4">
          <div className="h-6 bg-slate-200 rounded-full w-24"></div>
          <div className="h-4 bg-slate-200 rounded-md w-32 hidden md:block"></div>
          <div className="h-4 bg-slate-200 rounded-md w-48"></div>
          <div className="h-4 bg-slate-200 rounded-md w-24"></div>
          <div className="h-6 bg-slate-200 rounded-md w-16"></div>
        </div>
      ))}
    </div>
  </div>
);

export const DashboardStatsSkeleton = () => (
  <div
    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 mt-2 animate-pulse"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <span className="sr-only">Carregando indicadores do dashboard</span>
    {[...Array(4)].map((_, i) => (
      <div key={i} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between h-[160px]" aria-hidden="true">
        <div className="flex justify-between">
          <div className="space-y-2">
            <div className="h-3 bg-slate-200 rounded w-20"></div>
            <div className="h-8 bg-slate-200 rounded w-32"></div>
            <div className="h-3 bg-slate-200 rounded w-16 mt-2"></div>
          </div>
          <div className="w-12 h-12 bg-slate-200 rounded-2xl"></div>
        </div>
        <div className="flex items-center gap-2 mt-4">
           <div className="h-5 bg-slate-200 rounded w-12"></div>
           <div className="h-3 bg-slate-200 rounded w-24"></div>
        </div>
      </div>
    ))}
  </div>
);

const CHART_BAR_HEIGHTS = [38, 52, 44, 66, 58, 74, 48, 62, 40, 56];

export const ChartSkeleton = () => (
  <div
    className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col min-h-[400px] animate-pulse"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
     <span className="sr-only">Carregando gráfico</span>
     <div className="flex justify-between items-center mb-6">
       <div className="h-6 bg-slate-200 rounded w-48" aria-hidden="true"></div>
       <div className="h-8 bg-slate-200 rounded w-24" aria-hidden="true"></div>
     </div>
     <div className="flex-1 w-full flex items-end gap-2 pb-6" aria-hidden="true">
       {CHART_BAR_HEIGHTS.map((height, i) => (
         <div key={i} className="w-full bg-slate-200 rounded-t-md" style={{ height: `${height}%`}}></div>
       ))}
     </div>
  </div>
);
