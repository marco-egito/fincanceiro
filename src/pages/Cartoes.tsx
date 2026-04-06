import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { CartoesRepository, Cartao } from '../services/db/CartoesRepository';

export const Cartoes = () => {
  const { currentUser } = useAuth();
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) return;
    const repo = new CartoesRepository(currentUser.uid);
    const unsub = repo.listenCartoes((data) => {
       setCartoes(data);
       setLoading(false);
    });
    return () => unsub();
  }, [currentUser]);

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      
      {/* HEADER DA TELA */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Meus Cartões</h1>
          <p className="text-slate-500 font-medium mt-1">Gerencie seus limites, senhas e faturas.</p>
        </div>
        
        <button className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-3 rounded-xl shadow-lg shadow-slate-900/20 transition-all flex items-center gap-2">
          <i className="fa-solid fa-plus"></i>
          Novo Cartão
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-pulse">
           <div className="h-64 bg-slate-200 rounded-3xl"></div>
           <div className="h-64 bg-slate-200 rounded-3xl"></div>
           <div className="h-64 bg-slate-200 rounded-3xl"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {cartoes.map(cartao => {
            const usoTotal = 0; // Futura integração com getDespesasPendentesCartao
            const porcentagemUso = cartao.limite > 0 ? (usoTotal / cartao.limite) * 100 : 0;
            const colorTheme = cartao.cor || 'from-slate-700 to-slate-900';
            const shadowTheme = 'shadow-slate-500/20';

            let barraCor = 'bg-emerald-400';
            if (porcentagemUso > 75) barraCor = 'bg-amber-400';
            if (porcentagemUso > 90) barraCor = 'bg-red-500';

            return (
              <div key={cartao.id} className="relative group perspective">
                {/* O Cartão de Plástico Visual */}
                <div className={`relative h-56 rounded-3xl p-6 bg-gradient-to-tr ${colorTheme} shadow-2xl ${shadowTheme} overflow-hidden transform transition-all duration-300 group-hover:-translate-y-2 group-hover:rotate-1`}>
                  {/* Efeito Glassmorphism base */}
                  <div className="absolute inset-0 bg-white/5 backdrop-blur-2xl"></div>
                  
                  {/* Chip EMV */}
                  <div className="relative z-10 w-12 h-10 bg-gradient-to-br from-amber-200 to-amber-500 rounded-md opacity-80 mb-8 border border-white/20 shadow-inner"></div>

                  <div className="relative z-10 space-y-4">
                    <div className="flex justify-between items-end">
                      <div>
                        <p className="text-white/60 font-bold text-xs uppercase tracking-widest mb-1">Limite Total</p>
                        <h3 className="text-white font-black text-2xl tracking-tight">R$ {Number(cartao.limite).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
                      </div>
                      <i className="fa-brands fa-cc-visa text-white/50 text-4xl"></i>
                    </div>

                    <div className="flex justify-between items-center text-white/80 font-medium text-sm tracking-widest mt-auto">
                      <p>{cartao.banco || cartao.nome}</p>
                      <p>**** {cartao.finalBandeira || '0000'}</p>
                    </div>
                  </div>
                </div>

                {/* Box de Informações Abaixo do Cartão */}
                <div className="bg-white rounded-3xl p-6 mt-6 shadow-sm border border-slate-100">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-slate-500 font-bold text-sm">Fatura Atual</span>
                    <span className="text-slate-800 font-black text-lg">R$ {usoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                  
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-1000 ${barraCor}`} style={{ width: `${Math.min(porcentagemUso, 100)}%` }}></div>
                  </div>
                  
                  <div className="flex justify-between mt-4 text-xs font-bold">
                    <span className="text-slate-400">Fechamento: <span className="text-slate-600">Dia {cartao.fechamento}</span></span>
                    <span className="text-slate-400">Vencimento: <span className="text-slate-600">Dia {cartao.vencimento}</span></span>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* HISTÓRICO RECENTE DE FATURAS GLOBAIS */}
      <h2 className="text-xl font-black text-slate-800 tracking-tight mt-12 mb-6">Mesa de Operações de Crédito</h2>
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden flex items-center justify-center h-48">
          <p className="text-slate-400 font-bold"><i className="fa-solid fa-lock mr-2 text-slate-300"></i> O Repositório de Faturas integrará as Cloud Functions aqui em breve.</p>
      </div>
    
    </div>
  );
};
