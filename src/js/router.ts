export const router = {
  /**
   * Carrega o conteúdo HTML de uma página dentro do #app-content
   * @param page Nome do arquivo na pasta pages (ex: 'dashboard', 'receitas')
   */
  async loadPage(page: string): Promise<void> {
    const contentDiv = document.getElementById('app-content');

    if (!contentDiv) return;

    // 1. Estado de Carregamento
    contentDiv.innerHTML = `
      <div class="flex items-center justify-center h-full flex-col gap-4">
        <i class="fas fa-circle-notch fa-spin text-blue-500 text-3xl"></i>
        <p class="text-gray-400 font-medium">Carregando ${page}...</p>
      </div>
    `;

    // 2. Atualiza Menu Lateral (Visual Ativo)
    this.updateActiveMenu(page);

    // 3. Fecha o menu mobile se estiver aberto
    document.body.classList.remove('sidebar-open');

    try {
      // 4. Busca o HTML da página
      // O Vite serve os arquivos de public na raiz, então acessamos /pages/
      const response = await fetch(`/pages/${page}.html`);

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: Página não encontrada`);
      }

      const html = await response.text();

      // 5. Injeta o HTML
      contentDiv.innerHTML = html;

      // 6. Inicializa Scripts Específicos da Página
      // Aqui chamaremos as funções de cada módulo (dashboard.ts, receitas.ts, etc) futuramente
      this.initPageLogic(page);
    } catch (error) {
      console.error('Erro no Router:', error);
      contentDiv.innerHTML = `
        <div class="flex flex-col items-center justify-center h-full text-red-500">
          <i class="fas fa-exclamation-triangle text-4xl mb-2"></i>
          <p>Erro ao carregar a página <strong>${page}</strong>.</p>
          <button onclick="location.reload()" class="mt-4 px-4 py-2 bg-red-100 rounded-lg hover:bg-red-200 transition">
            Tentar Novamente
          </button>
        </div>
      `;
    }
  },

  /**
   * Atualiza a classe 'active' nos botões do menu
   */
  updateActiveMenu(page: string): void {
    // Remove active de todos
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.remove('active');
      // Remove estilo inline ou classes de cor se houver, resetando para o padrão
      btn.classList.remove('bg-blue-600', 'text-white');
    });

    // Adiciona active no atual
    const activeBtn = document.getElementById(`nav-${page}`);
    if (activeBtn) {
      activeBtn.classList.add('active');
    }
  },

  /**
   * Central de inicialização de scripts
   * Quando carregamos o HTML, o JS daquela página precisa rodar (gráficos, tabelas, etc)
   */
  async initPageLogic(page: string) {
    console.log(`Router: Inicializando lógica para [${page}]`);

    switch (page) {
      case 'dashboard':
        // No futuro: await dashboardService.init();
        break;
      case 'receitas':
        // No futuro: await receitasController.init();
        break;
      case 'despesas':
        // No futuro: await despesasController.init();
        break;
      case 'investimentos':
        // No futuro: await investimentosController.init();
        break;
      case 'configuracoes':
        // No futuro: await configController.init();
        break;
      default:
        console.warn(`Nenhuma lógica específica definida para ${page}`);
    }
  },
};
