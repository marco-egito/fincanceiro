/**
 * app.ts
 * Ponto de entrada da aplicação
 * Controle de Roteamento, Autenticação e Interface
 */

import authAPI from './auth';
import { ui } from './ui';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './init-firebase';

// GLOB IMPORT: Cria um mapa de todos os arquivos .ts na pasta atual.
// Isso garante que o Vite inclua esses arquivos no build de produção
// e saiba resolver o caminho correto (ex: assets/dashboard.js)
const pageModules = import.meta.glob('./*.ts');

const app = {
  init(): void {
    // Inicializa a Sidebar (Mobile)
    ui.initSidebar();

    // Observa o estado de autenticação (Login/Logout)
    authAPI.observeAuthState(async (user) => {
      const authContainer = document.getElementById('auth-container');
      const appContainer = document.getElementById('app-container');
      const appHeader = document.getElementById('app-header');

      if (user) {
        // --- USUÁRIO LOGADO ---
        authContainer?.classList.add('hidden');
        appContainer?.classList.remove('hidden');
        if (appHeader) appHeader.style.display = 'flex';

        // Busca dados extras do Firestore (Foto, Profissão, etc)
        let firestoreData = {};
        try {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          if (userSnap.exists()) {
            firestoreData = userSnap.data();
          }
        } catch (err) {
          console.error('Erro ao buscar dados do perfil:', err);
        }

        // Atualiza a interface com os dados do usuário
        ui.updateUserDisplay(user, firestoreData);

        // Redireciona para a última página acessada ou dashboard
        const lastPath = localStorage.getItem('currentPath') || 'dashboard';
        this.route(lastPath);
      } else {
        // --- USUÁRIO DESLOGADO (LOGIN/REGISTRO) ---
        authContainer?.classList.remove('hidden');
        appContainer?.classList.add('hidden');
        if (appHeader) appHeader.style.display = 'none';

        // Limpeza de UI: Remove blur e fecha menu se estiver aberto
        document.body.classList.remove('sidebar-open');
        document.getElementById('sidebarOverlay')?.classList.remove('visible');

        // --- LÓGICA DE CONVITE (HASH #register) ---
        // Se a URL tiver #register, abre a aba de criar conta automaticamente
        if (window.location.hash === '#register') {
          setTimeout(() => {
            const tabRegister = document.getElementById('tabRegister');
            // Simula o clique para ativar a aba e esconder o login
            if (tabRegister) tabRegister.click();

            // Exibe a notificação de boas-vindas
            ui.notify(
              'Bem-vindo! Crie sua conta para aceitar o convite.',
              'success'
            );
          }, 300); // Pequeno delay para garantir que os listeners estejam ativos
        }
      }
    });

    // Configura os ouvintes de eventos (Botões, Tabs, Forms)
    this.setupAuthListeners();
    this.setupUIListeners();
  },

  // Sistema de Roteamento Simples (SPA)
  async route(path: string): Promise<void> {
    const contentArea = document.getElementById('app-content');
    if (!contentArea) return;

    // Fecha o menu lateral automaticamente ao navegar
    document.body.classList.remove('sidebar-open');
    document.getElementById('sidebarOverlay')?.classList.remove('visible');

    try {
      // Carrega o HTML da página
      const response = await fetch(`/pages/${path}.html`);
      if (!response.ok) throw new Error(`Página não encontrada: ${path}`);

      const html = await response.text();
      contentArea.innerHTML = html;

      // Salva o estado
      localStorage.setItem('currentPath', path);

      // Atualiza título e menu
      this.updateHeaderTitle(path);
      this.updateActiveLink(path);

      // Inicializa o módulo TypeScript específico da página
      requestAnimationFrame(async () => {
        this.initPageModule(path);
      });
    } catch (err) {
      console.error('Erro ao rotear:', err);
      contentArea.innerHTML =
        '<p class="text-center text-red-500 mt-10">Erro ao carregar a página. Tente recarregar.</p>';
    }
  },

  // Atualiza o título no cabeçalho
  updateHeaderTitle(path: string) {
    const titleEl = document.getElementById('header-title');
    if (!titleEl) return;

    const pageInfo: Record<string, { title: string; subtitle: string }> = {
      dashboard: {
        title: 'Dashboard Financeiro',
        subtitle: 'Visão geral da sua saúde financeira',
      },
      receitas: {
        title: 'Gestão de Receitas',
        subtitle: 'Gerenciamento das entradas financeiras',
      },
      despesas: {
        title: 'Controle de Despesas',
        subtitle: 'Controle de gastos mensais',
      },
      investimentos: {
        title: 'Investimentos',
        subtitle: 'Gestão estratégica de ativos e evolução patrimonial',
      },
      configuracoes: {
        title: 'Ajustes do Sistema',
        subtitle: 'Configurações do sistema, metas e privacidade',
      },
    };

    const info = pageInfo[path] || {
      title: 'Gestor Financeiro',
      subtitle: 'Controle inteligente, finanças sem complicação.',
    };

    titleEl.innerHTML = `
      <span class="block text-lg font-bold">${info.title}</span>
      <span class="block text-[10px] font-normal opacity-80 mt-0.5">${info.subtitle}</span>
    `;
  },

  // Carrega dinamicamente o arquivo .ts correspondente à página usando import.meta.glob
  async initPageModule(path: string) {
    try {
      // Monta o caminho esperado do arquivo (baseado na estrutura do projeto)
      const modulePath = `./${path}.ts`;

      // Verifica se o módulo existe no mapa gerado pelo Vite
      if (pageModules[modulePath]) {
        // Executa a função de importação mapeada
        const mod = (await pageModules[modulePath]()) as any;

        // Monta o nome da função de inicialização (ex: initDashboard)
        const initFunc = `init${path.charAt(0).toUpperCase() + path.slice(1)}`;

        // Executa a função se ela existir no módulo
        if (mod[initFunc]) {
          mod[initFunc]();
        } else {
          // console.warn(`Função ${initFunc} não encontrada no módulo ${path}`);
        }
      } else {
        // Módulos que não existem (ex: páginas estáticas) são ignorados silenciosamente
        // console.log(`Nenhum script específico para: ${path}`);
      }
    } catch (e) {
      console.error(`Erro ao inicializar módulo ${path}:`, e);
    }
  },

  // Configura a troca de abas Login/Registro e os Submits
  setupAuthListeners(): void {
    const tabLogin = document.getElementById('tabLogin');
    const tabRegister = document.getElementById('tabRegister');
    const loginForm = document.getElementById('loginForm') as HTMLFormElement;
    const registerForm = document.getElementById(
      'registerForm'
    ) as HTMLFormElement;

    // Troca para Login
    tabLogin?.addEventListener('click', () => {
      loginForm?.classList.remove('hidden');
      registerForm?.classList.add('hidden');
      tabLogin.className =
        'flex-1 py-2 border-b-2 border-blue-600 text-blue-600 font-bold transition-all';
      tabRegister!.className =
        'flex-1 py-2 border-b-2 border-transparent text-slate-400 font-bold transition-all';
    });

    // Troca para Registro
    tabRegister?.addEventListener('click', () => {
      registerForm?.classList.remove('hidden');
      loginForm?.classList.add('hidden');
      tabRegister.className =
        'flex-1 py-2 border-b-2 border-blue-600 text-blue-600 font-bold transition-all';
      tabLogin!.className =
        'flex-1 py-2 border-b-2 border-transparent text-slate-400 font-bold transition-all';
    });

    // Submit Login
    loginForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (document.getElementById('loginEmail') as HTMLInputElement)
        .value;
      const pass = (
        document.getElementById('loginPassword') as HTMLInputElement
      ).value;
      const btn = loginForm.querySelector(
        'button[type="submit"]'
      ) as HTMLButtonElement;

      try {
        btn.disabled = true;
        btn.textContent = 'Entrando...';
        await authAPI.login(email, pass);
        // O redirecionamento acontece no observeAuthState
      } catch (error: any) {
        ui.notify(error.message || 'Erro ao entrar.', 'error');
        btn.disabled = false;
        btn.textContent = 'Entrar';
      }
    });

    // Submit Registro
    registerForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = (document.getElementById('registerName') as HTMLInputElement)
        .value;
      const email = (
        document.getElementById('registerEmail') as HTMLInputElement
      ).value;
      const pass = (
        document.getElementById('registerPassword') as HTMLInputElement
      ).value;
      const profession =
        (document.getElementById('registerProfession') as HTMLInputElement)
          ?.value || '';
      const phone =
        (document.getElementById('registerPhone') as HTMLInputElement)?.value ||
        '';
      const btn = registerForm.querySelector(
        'button[type="submit"]'
      ) as HTMLButtonElement;

      try {
        btn.disabled = true;
        btn.textContent = 'Criando conta...';
        await authAPI.register(email, pass, { name, profession, phone });
        // O redirecionamento acontece no observeAuthState
      } catch (error: any) {
        ui.notify(error.message || 'Erro ao criar conta.', 'error');
        btn.disabled = false;
        btn.textContent = 'Criar Conta';
      }
    });
  },

  setupUIListeners(): void {
    document.getElementById('logoutBtn')?.addEventListener('click', () => {
      if (confirm('Deseja realmente sair?')) authAPI.logout();
    });
  },

  updateActiveLink(path: string): void {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      // Remove estado ativo
      btn.classList.remove(
        'bg-white/20',
        'text-white',
        'shadow-inner',
        'active'
      );
      // Adiciona estado inativo
      btn.classList.add('text-white/70');

      // Se for o botão da rota atual
      if (btn.getAttribute('onclick')?.includes(path)) {
        btn.classList.remove('text-white/70');
        btn.classList.add(
          'active',
          'bg-white/20',
          'text-white',
          'shadow-sm',
          'border',
          'border-white/10'
        );
      }
    });
  },
};

// Expõe a função de roteamento globalmente para o HTML (onclick)
(window as any).route = (p: string) => app.route(p);

// Inicializa o App
document.addEventListener('DOMContentLoaded', () => app.init());
