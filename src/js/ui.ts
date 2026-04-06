export const ui = {
  formatCurrency(val: number | string): string {
    const value = typeof val === 'string' ? parseFloat(val) : val;
    return (value || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  },

  formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  },

  formatName(name: string): string {
    if (!name || typeof name !== 'string') return 'Usuário';
    const cleanName = name.includes('@') ? name.split('@')[0] : name;
    return cleanName
      .trim()
      .split(/\s+/)
      .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  },

  getInitials(name: string): string {
    const n = this.formatName(name).split(' ');
    return n.length > 1
      ? (n[0][0] + n[n.length - 1][0]).toUpperCase()
      : n[0][0].toUpperCase();
  },

  updateUserDisplay(user: any, extraData?: any): void {
    const nameStr =
      extraData?.name || user?.displayName || user?.email || 'Usuário';

    const fullName = this.formatName(nameStr);
    const nameParts = fullName.split(' ');
    const displayStr =
      nameParts.length > 1
        ? `${nameParts[0]} ${nameParts[nameParts.length - 1]}`
        : nameParts[0];

    document
      .querySelectorAll('.user-name-display')
      .forEach((el) => (el.textContent = displayStr));

    document
      .querySelectorAll('.user-initials')
      .forEach((el) => (el.textContent = this.getInitials(fullName)));

    const photoURL = extraData?.photoURL || user?.photoURL;
    if (photoURL) {
      document.querySelectorAll('.user-avatar').forEach((el) => {
        el.innerHTML = `<img src="${photoURL}" alt="${displayStr}" class="w-full h-full object-cover">`;
      });
    } else {
      document.querySelectorAll('.user-avatar').forEach((el) => {
        if (!el.querySelector('.user-initials')) {
          el.innerHTML = `<span class="user-initials">${this.getInitials(fullName)}</span>`;
        }
      });
    }
  },

  populateFamilySelectors(members: any[]): void {
    const select = document.getElementById(
      'filtro-familia'
    ) as HTMLSelectElement;
    if (!select) return;
    const current = select.value;
    select.innerHTML = '<option value="todos">Família (Todos)</option>';
    members.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.uid;
      opt.textContent = this.formatName(m.name || m.email);
      select.appendChild(opt);
    });
    select.value = current || 'todos';
  },

  initSidebar(): void {
    const btn = document.getElementById('mobileMenuBtn');
    const overlay = document.getElementById('sidebarOverlay');

    btn?.addEventListener('click', () => {
      document.body.classList.toggle('sidebar-open');
      overlay?.classList.toggle(
        'visible',
        document.body.classList.contains('sidebar-open')
      );
    });

    overlay?.addEventListener('click', () => {
      document.body.classList.remove('sidebar-open');
      overlay.classList.remove('visible');
    });
  },

  // --- FUNÇÃO NOTIFY (MODAL CENTRALIZADO) ---
  notify(message: string, type: 'success' | 'error' = 'success'): void {
    const existing = document.getElementById('custom-alert-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'custom-alert-overlay';
    // z-index altíssimo para garantir que fique acima de tudo
    overlay.className =
      'fixed inset-0 bg-black/60 backdrop-blur-sm z-[10000] flex items-center justify-center p-4 animate-fade-in';

    const isSuccess = type === 'success';
    const iconClass = isSuccess
      ? 'fa-check-circle text-green-500'
      : 'fa-exclamation-triangle text-red-500';
    const titleColor = isSuccess ? 'text-green-600' : 'text-red-600';
    const titleText = isSuccess ? 'Sucesso!' : 'Atenção!';
    const btnColor = isSuccess
      ? 'bg-green-600 hover:bg-green-700'
      : 'bg-red-600 hover:bg-red-700';

    const box = document.createElement('div');
    box.className =
      'bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center transform scale-100 transition-transform';

    box.innerHTML = `
      <div class="mb-4">
        <i class="fas ${iconClass} text-5xl"></i>
      </div>
      <h3 class="text-xl font-bold ${titleColor} mb-2">${titleText}</h3>
      <p class="text-gray-600 mb-6 text-sm">${message}</p>
      <button id="btn-close-alert" class="w-full py-3 ${btnColor} text-white font-bold rounded-xl shadow-lg transition-all transform hover:scale-[1.02]">
        OK
      </button>
    `;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const btn = document.getElementById('btn-close-alert');
    btn?.focus();

    const close = () => {
      overlay.classList.add('opacity-0');
      setTimeout(() => overlay.remove(), 200);
    };

    btn?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  },

  // --- NOVO: MODAL DE COMPARTILHAMENTO RECÍPROCO ---
  showReciprocalShareModal(
    inviterName: string,
    onConfirm: (perms: any) => void
  ): void {
    const overlay = document.createElement('div');
    overlay.className =
      'fixed inset-0 bg-black/80 backdrop-blur-sm z-[10001] flex items-center justify-center p-4 animate-fade-in';

    overlay.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 text-center relative overflow-hidden">
        <div class="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
        
        <div class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-600 text-2xl">
          <i class="fas fa-users"></i>
        </div>

        <h3 class="text-2xl font-black text-gray-800 mb-2">Bem-vindo(a) à Família!</h3>
        <p class="text-gray-600 mb-6">
          Você foi adicionado(a) ao grupo familiar de <strong class="text-blue-600">${inviterName}</strong>.
        </p>

        <div class="bg-blue-50 p-4 rounded-xl text-left mb-6 border border-blue-100">
          <p class="text-sm font-bold text-blue-800 mb-3 text-center">Deseja compartilhar seus dados com ele(a)?</p>
          
          <div class="space-y-3">
            <label class="flex items-center gap-3 cursor-pointer p-2 hover:bg-white rounded-lg transition-colors">
              <input type="checkbox" id="shareTudo" class="w-5 h-5 text-blue-600 rounded focus:ring-0" checked>
              <span class="font-bold text-gray-700">Compartilhar Tudo</span>
            </label>
            <div class="pl-8 grid grid-cols-2 gap-2 text-sm text-gray-500">
              <label class="flex items-center gap-2"><input type="checkbox" id="shareReceitas" class="share-item rounded text-blue-600" checked> Receitas</label>
              <label class="flex items-center gap-2"><input type="checkbox" id="shareDespesas" class="share-item rounded text-blue-600" checked> Despesas</label>
              <label class="flex items-center gap-2"><input type="checkbox" id="shareInvest" class="share-item rounded text-blue-600" checked> Investimentos</label>
            </div>
          </div>
        </div>

        <div class="flex gap-3">
          <button id="btn-skip-share" class="flex-1 py-3 bg-gray-100 text-gray-500 font-bold rounded-xl hover:bg-gray-200 transition-colors">
            Não Compartilhar
          </button>
          <button id="btn-confirm-share" class="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg transition-transform hover:scale-[1.02]">
            Compartilhar
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Lógica dos Checkboxes
    const checkTudo = overlay.querySelector('#shareTudo') as HTMLInputElement;
    const items = overlay.querySelectorAll(
      '.share-item'
    ) as NodeListOf<HTMLInputElement>;

    checkTudo.addEventListener('change', () => {
      items.forEach((i) => (i.checked = checkTudo.checked));
    });

    items.forEach((i) => {
      i.addEventListener('change', () => {
        const all = Array.from(items).every((x) => x.checked);
        checkTudo.checked = all;
      });
    });

    // Botões
    const close = () => overlay.remove();

    overlay.querySelector('#btn-skip-share')?.addEventListener('click', () => {
      onConfirm({ receitas: false, despesas: false, investimentos: false });
      close();
    });

    overlay
      .querySelector('#btn-confirm-share')
      ?.addEventListener('click', () => {
        onConfirm({
          receitas: (
            overlay.querySelector('#shareReceitas') as HTMLInputElement
          ).checked,
          despesas: (
            overlay.querySelector('#shareDespesas') as HTMLInputElement
          ).checked,
          investimentos: (
            overlay.querySelector('#shareInvest') as HTMLInputElement
          ).checked,
        });
        close();
      });
  },
};

(window as any).ui = ui;
export default ui;
