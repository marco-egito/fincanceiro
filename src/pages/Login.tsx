import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../services/firebase';
import toast from 'react-hot-toast';
import '../css/login-moderno.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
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
    <div className="login-page-container">
      <main className="login-page">
        <section className="login-hero" aria-labelledby="login-title">
          <div className="login-hero__content">
            <div className="login-brand-mark">
              <i className="fa-solid fa-chart-pie"></i>
            </div>
            <p className="login-eyebrow">Financeiro Pro</p>
            <h1 id="login-title">
              Inteligência financeira para o seu futuro.
            </h1>
            <p className="login-copy">
              Simplifique suas finanças e alcance seus objetivos com nossa plataforma exclusiva. Tenha total controle sobre seu patrimônio com métricas em tempo real.
            </p>

            <div className="login-metrics" aria-label="Pilares do financeiro">
              <article>
                <strong>01</strong>
                <span>Visão Global</span>
              </article>
              <article>
                <strong>02</strong>
                <span>Controle</span>
              </article>
              <article>
                <strong>03</strong>
                <span>Crescimento</span>
              </article>
            </div>
          </div>
        </section>

        <section className="login-card" aria-label="Acesso à conta">
          <div className="login-card__glow" />
          <div className="login-card__header">
            <span>Acesso Restrito</span>
            <h2>Entrar no Sistema</h2>
            <p>Entre com seu e-mail e senha para gerenciar seu patrimônio.</p>
          </div>

          <form className="login-partner-form" onSubmit={handleLogin}>
            <label>
              E-mail de Acesso
              <input
                autoComplete="email"
                inputMode="email"
                placeholder="seu@email.com"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label>
              Senha
              <input
                autoComplete="current-password"
                placeholder="Sua senha"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            <button className="login-button" disabled={loading} type="submit">
              {loading ? 'Autenticando...' : 'Acessar Conta'}
            </button>

            <button
              className="login-partner-reset"
              type="button"
              onClick={() => toast('Funcionalidade de recuperar senha em breve.', { icon: 'ℹ️' })}
            >
              Esqueci minha senha
            </button>
          </form>

          <div className="login-card__footer" style={{ marginTop: '2rem' }}>
            <span>Ambiente Seguro</span>
            <p>
              Criptografia e proteção avançada de dados para garantir que seu patrimônio esteja sempre seguro.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Login;
