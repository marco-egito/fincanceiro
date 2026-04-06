import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../services/firebase';
import toast from 'react-hot-toast';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const toastId = toast.loading('Autenticando...');
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast.success('Bem-vindo de volta!', { id: toastId });
      navigate('/dashboard');
    } catch (error) {
      toast.error('E-mail ou senha incorretos.', { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex w-full bg-slate-50 relative overflow-hidden">
      
      {/* BACKGROUND EFFECTS */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/20 rounded-full blur-3xl pointer-events-none"></div>

      {/* LEFT SIDE: FORM */}
      <div className="w-full lg:w-[45%] flex flex-col justify-center items-center px-8 sm:px-12 relative z-10">
        <div className="w-full max-w-sm">
          
          <div className="mb-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="w-14 h-14 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/30 mb-6">
              <i className="fa-solid fa-vault text-2xl"></i>
            </div>
            <h1 className="text-4xl font-black text-slate-800 tracking-tighter mb-2">Acesso Restrito</h1>
            <p className="text-slate-500 font-medium">Controle seu patrimônio financeiro no padrão Private.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-150">
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1">E-mail de Acesso</label>
               <input
                 type="email"
                 placeholder="seu@email.com"
                 value={email}
                 onChange={(e) => setEmail(e.target.value)}
                 className="w-full px-5 py-4 bg-white/80 backdrop-blur-sm rounded-2xl outline-none border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all font-bold text-slate-700 shadow-sm"
                 required
               />
            </div>
            <div>
               <div className="flex justify-between items-center mb-2 mx-1">
                 <label className="text-xs font-bold text-slate-500 uppercase">Senha</label>
                 <a href="#" className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors">Esqueceu?</a>
               </div>
               <input
                 type="password"
                 placeholder="••••••••"
                 value={password}
                 onChange={(e) => setPassword(e.target.value)}
                 className="w-full px-5 py-4 bg-white/80 backdrop-blur-sm rounded-2xl outline-none border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all font-bold text-slate-700 shadow-sm"
                 required
               />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className={`w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-lg transition-all shadow-xl shadow-slate-900/20 mt-4 hover:scale-[1.02] active:scale-[0.98] ${loading ? 'opacity-70 cursor-wait' : ''}`}
            >
              {loading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : 'Entrar na Plataforma'}
            </button>
          </form>

        </div>
      </div>

      {/* RIGHT SIDE: PRESENTATION (Hidden on mobile) */}
      <div className="hidden lg:flex w-[55%] bg-slate-900 flex-col items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-purple-800/20"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        
        <div className="max-w-lg text-center relative z-10 animate-in fade-in slide-in-from-right-8 duration-1000">
          <div className="w-full h-80 bg-white/10 backdrop-blur-md border border-white/10 rounded-[2.5rem] shadow-2xl p-8 flex flex-col justify-between mb-10 overflow-hidden relative">
             <div className="absolute -right-12 -top-12 w-48 h-48 bg-blue-500/40 rounded-full blur-3xl"></div>
             <div>
                <p className="text-white/60 font-bold uppercase tracking-widest text-sm text-left">Patrimônio Líquido Acumulado</p>
                <h3 className="text-white font-black text-5xl tracking-tighter text-left mt-2">R$ 143.080,00</h3>
             </div>
             <div className="w-full h-32 bg-gradient-to-t from-emerald-400/20 to-transparent rounded-b-[2rem] border-b-4 border-emerald-400 mt-4 flex items-end px-4 pb-4">
                <span className="text-emerald-400 font-bold text-sm bg-emerald-400/10 px-3 py-1 rounded-full"><i className="fa-solid fa-arrow-trend-up mr-2"></i> +14.2% a.a</span>
             </div>
          </div>
          
          <h2 className="text-3xl font-black text-white tracking-tight mb-4">Bem-vindo ao Padrão Ouro.</h2>
          <p className="text-slate-400 font-medium text-lg leading-relaxed">
            Tenha a clareza e as rédeas da sua vida financeira com métricas em tempo real, 
            arquitetura enxuta e layout de alto nível.
          </p>
        </div>
      </div>

    </div>
  );
};

export default Login;
