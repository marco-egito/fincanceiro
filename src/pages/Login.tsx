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
    <div className="min-h-screen flex w-full bg-brand-light relative overflow-hidden font-sans">
      
      {/* LEFT SIDE: FORM */}
      <div className="w-full lg:w-[40%] flex flex-col justify-center items-center px-8 sm:px-12 relative z-10 bg-white/95 backdrop-blur-2xl shadow-[10px_0_30px_rgba(0,0,0,0.1)]">
        <div className="w-full max-w-sm">
          
          <div className="flex flex-col items-center lg:items-start mb-10 animate-fade-in transition-all duration-700">
            <div className="w-16 h-16 bg-gradient-to-br from-primary to-brand-dark rounded-2xl flex items-center justify-center text-brand-light shadow-lg mb-6 shadow-[#2A3B4E]/20">
              <i className="fa-solid fa-chart-pie text-3xl"></i>
            </div>
            <h1 className="text-4xl font-black text-primary tracking-tight mb-2 text-center lg:text-left w-full">Acesso Restrito</h1>
            <p className="text-primary-hover font-medium text-center lg:text-left w-full">Entre para gerenciar seu patrimônio.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6 animate-fade-in transition-all duration-700 delay-150">
            <div>
               <label className="block text-xs font-bold text-primary-hover uppercase mb-2 ml-1">E-mail de Acesso</label>
               <input
                 type="email"
                 placeholder="seu@email.com"
                 autoComplete="username"
                 value={email}
                 onChange={(e) => setEmail(e.target.value)}
                 className="w-full px-5 py-4 bg-white rounded-2xl outline-none border-2 border-brand-light/70 focus:border-success focus:ring-4 focus:ring-success/10 transition-all font-semibold text-primary shadow-sm"
                 required
               />
            </div>
            <div>
               <div className="flex justify-between items-center mb-2 mx-1">
                 <label className="text-xs font-bold text-primary-hover uppercase">Senha</label>
                 <a href="#" className="text-xs font-bold text-success hover:text-brand-dark transition-colors">Esqueceu a senha?</a>
               </div>
               <input
                 type="password"
                 placeholder="••••••••"
                 autoComplete="current-password"
                 value={password}
                 onChange={(e) => setPassword(e.target.value)}
                 className="w-full px-5 py-4 bg-white rounded-2xl outline-none border-2 border-brand-light/70 focus:border-success focus:ring-4 focus:ring-success/10 transition-all font-semibold text-primary shadow-sm"
                 required
               />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className={`w-full bg-success hover:bg-brand-dark text-white py-4 rounded-2xl font-black text-lg transition-all shadow-lg shadow-success/30 mt-4 hover:translate-y-[-2px] active:translate-y-0 flex justify-center items-center ${loading ? 'opacity-70 cursor-wait' : ''}`}
            >
              {loading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : 'Acessar Conta'}
            </button>
          </form>

        </div>
      </div>

      {/* RIGHT SIDE: PRESENTATION (Hidden on mobile) */}
      <div className="hidden lg:flex w-[60%] flex-col items-center justify-center relative overflow-hidden bg-primary shadow-inner">
        {/* Background Image Setup */}
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-50 mix-blend-overlay"
          style={{ backgroundImage: `url('/login_image.png')` }}
        />
        
        {/* Gradients to blend colors smoothly */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/95 via-primary/80 to-brand-dark/90 pointer-events-none"></div>
        
        {/* Content */}
        <div className="max-w-2xl text-center relative z-20 p-12 w-full animate-fade-in transition-all duration-1000">
          
          <div className="w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.3)] p-12 flex flex-col justify-between text-left overflow-hidden relative group">
             
             {/* decorative blob */}
             <div className="absolute -right-20 -top-20 w-80 h-80 bg-success/20 rounded-full blur-3xl group-hover:bg-success/30 transition-all duration-1000 pointer-events-none"></div>
             <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-primary-hover/20 rounded-full blur-3xl group-hover:bg-primary-hover/30 transition-all duration-1000 pointer-events-none"></div>
             
             <div className="relative z-10 w-full animate-fade-in">
                <div className="w-16 h-16 rounded-full bg-brand-light/10 flex items-center justify-center mb-8 border border-brand-light/20 shadow-sm">
                   <i className="fa-solid fa-quote-left text-2xl text-brand-light"></i>
                </div>
                
                <h2 className="text-3xl lg:text-5xl font-black text-white tracking-tight leading-tight mb-6">
                  Inteligência financeira <br /> <span className="text-brand-light">para o seu futuro.</span>
                </h2>
                
                <p className="text-brand-light/80 font-normal text-lg leading-relaxed mb-10 max-w-lg">
                  Simplifique suas finanças e alcance seus objetivos com nossa plataforma exclusiva. 
                  Tenha total controle sobre seu patrimônio com métricas em tempo real e análises profundas no padrão ouro.
                </p>
                
                <div className="flex items-center gap-6 pt-6 border-t border-white/10">
                  <div className="w-14 h-14 rounded-2xl bg-success flex items-center justify-center shadow-lg shadow-success/20">
                    <i className="fa-solid fa-shield-halved text-white text-xl"></i>
                  </div>
                  <div>
                    <h4 className="text-white font-bold text-lg mb-1">Ambiente Seguro</h4>
                    <p className="text-brand-light/60 text-sm font-medium">Criptografia e proteção de dados avançada</p>
                  </div>
                </div>
             </div>
          </div>
          
        </div>
      </div>

    </div>
  );
};

export default Login;
