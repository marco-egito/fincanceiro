/**
 * configuracoes.ts
 * Gestão de Perfil, Metas, Notificações, Família e Cartões
 */

import { auth, db } from './init-firebase';
import { updateProfile, deleteUser } from 'firebase/auth';
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import firestoreAPI from './firestore';
import { ui } from './ui';
import { Cartao } from '../types';

export async function initConfiguracoes(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  configurarAbasInternas();
  carregarMembrosFamiliaUI();
  inicializarCartoesUI(user.uid);
  configurarModalCartao();

  try {
    await carregarDadosPerfil(user);
    vincularLogicaAvatar();
  } catch (error) {
    console.error('Erro ao carregar perfil:', error);
  }

  vincularEventosFormularios();
  configurarZonaDeSeguranca();
}

function configurarModalCartao() {
  const modal = document.getElementById('modalCartao');
  const btnAbrir = document.getElementById('btnAbrirModalCartao');
  const btnFechar = document.getElementById('btnFecharModalCartao');
  const form = document.getElementById('formCartao') as HTMLFormElement;
  const inputId = document.getElementById('cartaoId') as HTMLInputElement;
  const title = document.getElementById('modalCartaoTitle');
  const btnSubmit = document.getElementById('btnSubmitCartao');

  if (modal && btnAbrir && btnFechar) {
    // Ao clicar em "Novo Cartão", reseta o formulário para modo de criação
    btnAbrir.addEventListener('click', () => {
      if (form) form.reset();
      if (inputId) inputId.value = ''; // Garante que não tem ID
      if (title)
        title.innerHTML =
          '<i class="fas fa-credit-card text-blue-500"></i> Novo Cartão';
      if (btnSubmit)
        btnSubmit.innerHTML = '<i class="fas fa-save mr-2"></i> Salvar Cartão';
      modal.classList.add('open');
    });

    btnFechar.addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });
  }
}

function configurarAbasInternas(): void {
  const botoes = document.querySelectorAll('.tab-btn');
  const activeClasses = [
    'bg-blue-100',
    'text-blue-700',
    'shadow-sm',
    'font-bold',
  ];
  const inactiveClasses = [
    'bg-transparent',
    'text-gray-500',
    'hover:bg-white',
    'hover:text-gray-700',
    'hover:shadow-sm',
    'font-medium',
  ];

  botoes.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const abaAlvo = btn.id.replace('tab', '');

      document.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.remove(...activeClasses);
        b.classList.add(...inactiveClasses);
      });

      document.querySelectorAll('.tab-content').forEach((c) => {
        c.classList.remove('active');
        c.classList.add('hidden');
      });

      btn.classList.remove(...inactiveClasses);
      btn.classList.add(...activeClasses);

      const content = document.getElementById(`content${abaAlvo}`);
      if (content) {
        content.classList.remove('hidden');
        content.classList.add('active');
      }
    });
  });
}

async function carregarDadosPerfil(user: any): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);

  const emailInput = document.getElementById(
    'profileEmail'
  ) as HTMLInputElement;
  const nomeInput = document.getElementById('profileName') as HTMLInputElement;
  if (emailInput) emailInput.value = user.email || '';

  const previewContainer = document.getElementById('profile-preview-container');
  const initialsSpan = document.getElementById('profile-initials-preview');

  if (snap.exists()) {
    const d = snap.data() as any;
    if (nomeInput) nomeInput.value = d.name || user.displayName || '';

    if (d.photoURL && previewContainer) {
      previewContainer.innerHTML = `<img src="${d.photoURL}" id="current-avatar-img" class="w-full h-full object-cover rounded-3xl">`;
    } else if (initialsSpan) {
      initialsSpan.textContent = ui.getInitials(
        d.name || user.displayName || 'U'
      );
    }

    (document.getElementById('profileProfession') as HTMLInputElement).value =
      d.profession || '';
    (document.getElementById('profilePhone') as HTMLInputElement).value =
      d.phone || '';
    (document.getElementById('profileCity') as HTMLInputElement).value =
      d.city || '';
    (document.getElementById('profileState') as HTMLInputElement).value =
      d.state || '';

    const metaPatrimonio = document.getElementById(
      'meta-patrimonio'
    ) as HTMLInputElement;
    const metaAporte = document.getElementById(
      'meta-aporte-mensal'
    ) as HTMLInputElement;
    if (metaPatrimonio) metaPatrimonio.value = d.metaPatrimonio || '';
    if (metaAporte) metaAporte.value = d.metaAporteMensal || '';

    const notifyVenc = document.getElementById(
      'notify-vencimentos'
    ) as HTMLInputElement;
    const notifyResumo = document.getElementById(
      'notify-resumo'
    ) as HTMLInputElement;
    if (notifyVenc) notifyVenc.checked = d.notifyVencimentos !== false;
    if (notifyResumo) notifyResumo.checked = !!d.notifyResumo;
  }
}

function vincularEventosFormularios(): void {
  const fPerfil = document.getElementById('formPerfil') as HTMLFormElement;
  const fFamilia = document.getElementById('formFamilia') as HTMLFormElement;
  const fCartao = document.getElementById('formCartao') as HTMLFormElement;
  const fNotificacoes = document.getElementById(
    'formNotificacoes'
  ) as HTMLFormElement;
  const btnSalvarMetas = document.getElementById('btn-salvar-metas');

  if (fPerfil) {
    fPerfil.onsubmit = async (e: Event) => {
      e.preventDefault();
      const user = auth.currentUser;
      if (!user) return;

      const btn = document.getElementById(
        'btn-save-profile'
      ) as HTMLButtonElement;
      const novoNome = (
        document.getElementById('profileName') as HTMLInputElement
      ).value;
      const tempImg = document.getElementById(
        'temp-avatar-preview'
      ) as HTMLImageElement;

      try {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

        await updateProfile(user, { displayName: novoNome });
        const updateData: any = {
          name: novoNome,
          profession: (
            document.getElementById('profileProfession') as HTMLInputElement
          ).value,
          phone: (document.getElementById('profilePhone') as HTMLInputElement)
            .value,
          city: (document.getElementById('profileCity') as HTMLInputElement)
            .value,
          state: (document.getElementById('profileState') as HTMLInputElement)
            .value,
        };
        if (tempImg) updateData.photoURL = tempImg.src;

        await updateDoc(doc(db, 'users', user.uid), updateData);
        ui.updateUserDisplay(user);
        ui.notify('Perfil salvo com sucesso!');
      } catch (error: any) {
        ui.notify('Erro ao salvar: ' + error.message, 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = 'Salvar Alterações';
      }
    };
  }

  if (btnSalvarMetas) {
    btnSalvarMetas.onclick = async () => {
      const user = auth.currentUser;
      if (!user) return;
      const metaPatrimonio = (
        document.getElementById('meta-patrimonio') as HTMLInputElement
      ).value;
      const metaAporte = (
        document.getElementById('meta-aporte-mensal') as HTMLInputElement
      ).value;

      try {
        await updateDoc(doc(db, 'users', user.uid), {
          metaPatrimonio: Number(metaPatrimonio),
          metaAporteMensal: Number(metaAporte),
        });
        ui.notify('Metas financeiras salvas!');
      } catch (error: any) {
        ui.notify('Erro ao salvar metas: ' + error.message, 'error');
      }
    };
  }

  if (fNotificacoes) {
    fNotificacoes.onsubmit = async (e) => {
      e.preventDefault();
      const user = auth.currentUser;
      if (!user) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          notifyVencimentos: (
            document.getElementById('notify-vencimentos') as HTMLInputElement
          ).checked,
          notifyResumo: (
            document.getElementById('notify-resumo') as HTMLInputElement
          ).checked,
        });
        ui.notify('Preferências salvas!');
      } catch (error: any) {
        ui.notify('Erro ao salvar notificações.', 'error');
      }
    };
  }

  // --- VÍNCULO DE FAMÍLIA ---
  if (fFamilia) {
    // Inicializa lógica de checkboxes
    const checkTudo = document.getElementById('permTudo') as HTMLInputElement;
    const permItems = document.querySelectorAll(
      '.perm-item'
    ) as NodeListOf<HTMLInputElement>;

    if (checkTudo) {
      checkTudo.addEventListener('change', () => {
        permItems.forEach((i) => (i.checked = checkTudo.checked));
      });

      permItems.forEach((i) => {
        i.addEventListener('change', () => {
          const allChecked = Array.from(permItems).every(
            (item) => item.checked
          );
          checkTudo.checked = allChecked;
        });
      });
    }

    fFamilia.onsubmit = async (e: Event) => {
      e.preventDefault();
      const emailInput = document.getElementById(
        'emailConvidado'
      ) as HTMLInputElement;
      const roleInput = document.getElementById(
        'roleConvidado'
      ) as HTMLSelectElement;
      const btnConvite = fFamilia.querySelector('button');

      if (!emailInput.value) return;

      // Captura Permissões
      const permissoes = {
        receitas:
          (document.getElementById('permReceitas') as HTMLInputElement)
            ?.checked || false,
        despesas:
          (document.getElementById('permDespesas') as HTMLInputElement)
            ?.checked || false,
        investimentos:
          (document.getElementById('permInvestimentos') as HTMLInputElement)
            ?.checked || false,
      };

      try {
        if (btnConvite) {
          btnConvite.disabled = true;
          btnConvite.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        }

        const status = await firestoreAPI.adicionarMembroFamilia(
          emailInput.value,
          roleInput.value,
          permissoes
        );

        if (status === 'linked') {
          ui.notify(`Membro vinculado com sucesso: ${emailInput.value}`);
        } else {
          ui.notify(
            `Convite enviado para ${emailInput.value}. O usuário precisa criar uma conta.`
          );
        }

        fFamilia.reset();

        // Reset visual dos checkboxes
        if (checkTudo) checkTudo.checked = false;
        permItems.forEach((i) => (i.checked = false));

        await carregarMembrosFamiliaUI();
      } catch (error: any) {
        console.error(error);
        ui.notify(error.message || 'Erro ao vincular membro.', 'error');
      } finally {
        if (btnConvite) {
          btnConvite.disabled = false;
          btnConvite.innerText = 'Enviar Convite';
        }
      }
    };
  }

  // --- LÓGICA DE CARTÕES (CRIAR E ATUALIZAR) ---
  if (fCartao) {
    fCartao.onsubmit = async (e: Event) => {
      e.preventDefault();
      const inputId = document.getElementById('cartaoId') as HTMLInputElement;
      const id = inputId?.value;

      const dadosCartao = {
        nome: (document.getElementById('cartaoNome') as HTMLInputElement).value,
        limite: Number(
          (document.getElementById('cartaoLimite') as HTMLInputElement).value
        ),
        diaFechamento: Number(
          (document.getElementById('cartaoFechamento') as HTMLInputElement)
            .value
        ),
        diaVencimento: Number(
          (document.getElementById('cartaoVencimento') as HTMLInputElement)
            .value
        ),
      };

      try {
        if (id) {
          // Modo Edição
          await firestoreAPI.updateCartao(id, dadosCartao);
          ui.notify('Cartão atualizado com sucesso!');
        } else {
          // Modo Criação
          await firestoreAPI.addCartao(dadosCartao);
          ui.notify('Cartão adicionado!');
        }

        fCartao.reset();
        if (inputId) inputId.value = ''; // Limpa ID
        document.getElementById('modalCartao')?.classList.remove('open');
      } catch (error) {
        ui.notify('Erro ao salvar cartão.', 'error');
      }
    };
  }
}

function vincularLogicaAvatar(): void {
  const inputAvatar = document.getElementById(
    'input-avatar'
  ) as HTMLInputElement;
  const inputNome = document.getElementById('profileName') as HTMLInputElement;
  const previewContainer = document.getElementById('profile-preview-container');
  const initialsSpan = document.getElementById('profile-initials-preview');

  inputNome?.addEventListener('input', () => {
    if (!previewContainer?.querySelector('img') && initialsSpan) {
      initialsSpan.textContent = ui.getInitials(inputNome.value);
    }
  });

  inputAvatar?.addEventListener('change', (e: any) => {
    const file = e.target.files[0];
    if (file && file.size > 800000) {
      ui.notify('Imagem muito grande. Limite de 800KB.', 'error');
      return;
    }
    if (file && previewContainer) {
      const reader = new FileReader();
      reader.onload = (ev: any) => {
        previewContainer.innerHTML = `<img src="${ev.target.result}" id="temp-avatar-preview" class="w-full h-full object-cover rounded-3xl">`;
      };
      reader.readAsDataURL(file);
    }
  });
}

function configurarZonaDeSeguranca(): void {
  const btnReset = document.getElementById('btn-reset-data');
  if (btnReset) {
    btnReset.onclick = async () => {
      if (
        confirm(
          'Deseja excluir permanentemente todos os seus dados financeiros?'
        )
      ) {
        await executarExclusaoTotalDados();
      }
    };
  }
}

async function executarExclusaoTotalDados(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const batch = writeBatch(db);
    const colecoes = ['receitas', 'despesas', 'investimentos', 'cartoes'];
    for (const nomeColecao of colecoes) {
      const q = query(
        collection(db, nomeColecao),
        where('userId', '==', user.uid)
      );
      const snapshot = await getDocs(q);
      snapshot.forEach((docSnap) => batch.delete(docSnap.ref));
    }
    batch.delete(doc(db, 'users', user.uid));
    await batch.commit();
    await deleteUser(user);
    ui.notify('Conta excluída.');
    window.location.reload();
  } catch (error: any) {
    ui.notify('Erro ao excluir: ' + error.message, 'error');
  }
}

async function carregarMembrosFamiliaUI(): Promise<void> {
  const lista = document.getElementById('listaFamilia');
  if (!lista) return;
  const user = auth.currentUser;

  try {
    const membros = await firestoreAPI.getConnectedMembersDetails();
    lista.innerHTML = membros
      .map((m) => {
        const isMe = m.status === 'me' || m.uid === user?.uid;
        const isPending = m.status === 'pendente';

        const nameClass = isPending
          ? 'text-slate-400 italic'
          : 'text-gray-800 font-bold';
        const statusBadge = isPending
          ? '<span class="bg-amber-100 text-amber-700 text-[9px] px-1 rounded ml-2">Pendente</span>'
          : '';

        return `
        <tr class="border-b text-sm hover:bg-slate-50 transition-colors">
            <td class="py-4 px-6 flex items-center gap-3">
                <div class="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">
                    ${ui.getInitials(m.name || 'U')}
                </div>
                <div>
                    <p class="${nameClass}">
                        ${m.name} ${statusBadge}
                    </p>
                    <p class="text-[10px] text-gray-400">${m.email}</p>
                </div>
            </td>
            <td class="py-4 px-6">
                <span class="bg-blue-50 text-blue-600 font-bold uppercase text-[10px] px-2 py-1 rounded-md">
                    ${m.role || 'Membro'}
                </span>
            </td>
            <td class="py-4 px-6 text-right">
                ${
                  !isMe
                    ? `
                <button onclick="window.removerMembroFamilia('${m.uid}', ${isPending})" class="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors" title="Remover Membro">
                    <i class="fas fa-trash-alt"></i>
                </button>`
                    : '<span class="text-gray-300 text-xs italic">--</span>'
                }
            </td>
        </tr>`;
      })
      .join('');
  } catch (error) {
    console.error(error);
  }
}

function gerarCorFallback(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash % 360);
  return `hsl(${hue}, 75%, 40%)`;
}

async function inicializarCartoesUI(uid: string): Promise<void> {
  const container = document.getElementById('listaCartoesConfig');
  if (!container) return;

  const membros = await firestoreAPI.getConnectedMembersDetails();
  const mapNomes: { [key: string]: string } = {};
  const idsFamilia = membros
    .map((m) => {
      if (m.status !== 'pendente' && m.uid) {
        mapNomes[m.uid] = m.name || m.email.split('@')[0];
        return m.uid;
      }
      return null;
    })
    .filter(Boolean);

  const targetUids = idsFamilia.length > 0 ? idsFamilia : [uid];

  firestoreAPI.listenCartoes(async (cartoes: Cartao[]) => {
    if (cartoes.length === 0) {
      container.innerHTML =
        '<p class="text-gray-500 text-sm italic text-center py-4 col-span-3">Nenhum cartão cadastrado na família.</p>';
      return;
    }

    const cartoesComUso = await Promise.all(
      cartoes.map(async (c) => {
        // cast para any para evitar erros de tipagem
        const usado = await (firestoreAPI as any).calcularGastoAtualCartao(
          c.id
        );
        return { ...c, usado };
      })
    );

    container.innerHTML = cartoesComUso
      .map((c) => {
        const corFundo = c.cor || gerarCorFallback(c.id!);
        const percentualUso = Math.min((c.usado / c.limite) * 100, 100);
        const corBarra =
          percentualUso > 90
            ? 'bg-red-500'
            : percentualUso > 70
              ? 'bg-orange-400'
              : 'bg-green-500';
        const dono =
          c.userId === uid ? 'Meu' : mapNomes[c.userId] || 'Familiar';

        // Escapar aspas simples no nome para evitar quebrar o HTML
        const safeNome = c.nome ? c.nome.replace(/'/g, "\\'") : '';

        return `
        <div class="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
            <div class="absolute left-0 top-0 bottom-0 w-1.5" style="background-color: ${corFundo}"></div>
            <div class="flex justify-between items-start mb-3 ml-3">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shadow-sm" style="background-color: ${corFundo}">
                        <i class="fas fa-credit-card"></i>
                    </div>
                    <div>
                        <h4 class="font-bold text-gray-800 text-sm">${c.nome}</h4>
                        <span class="text-[10px] uppercase font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">${dono}</span>
                    </div>
                </div>
                ${
                  c.userId === uid
                    ? `
                <div class="flex gap-1">
                    <button onclick="window.editarCartao('${c.id}', '${safeNome}', ${c.limite}, ${c.diaFechamento}, ${c.diaVencimento})" class="text-gray-300 hover:text-blue-500 hover:bg-blue-50 p-2 rounded-full transition-colors" title="Editar Cartão">
                         <i class="fas fa-pen"></i>
                    </button>
                    <button onclick="window.excluirCartao('${c.id}')" class="text-gray-300 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-colors" title="Excluir Cartão">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>`
                    : ''
                }
            </div>
            <div class="ml-3 mt-4">
                <div class="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Usado: <span class="font-bold text-gray-700">${ui.formatCurrency(c.usado)}</span></span>
                    <span>Limite: ${ui.formatCurrency(c.limite)}</span>
                </div>
                <div class="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div class="h-full ${corBarra} transition-all duration-500" style="width: ${percentualUso}%"></div>
                </div>
            </div>
            <div class="ml-3 mt-4 flex gap-4 text-[10px] text-gray-400 font-medium">
                <span class="flex items-center gap-1"><i class="far fa-calendar-times"></i> Fecha dia ${c.diaFechamento}</span>
                <span class="flex items-center gap-1"><i class="far fa-calendar-check"></i> Vence dia ${c.diaVencimento}</span>
            </div>
        </div>`;
      })
      .join('');
  }, targetUids);
}

// Global Functions
(window as any).excluirCartao = async (id: string) => {
  if (confirm('Tem a certeza que deseja remover este cartão?')) {
    try {
      await firestoreAPI.deleteCartao(id);
      ui.notify('Cartão removido com sucesso!');
    } catch (e: any) {
      console.error(e);
      ui.notify('Erro ao excluir o cartão.', 'error');
    }
  }
};

(window as any).removerMembroFamilia = async (
  id: string,
  isPending: boolean
) => {
  const msg = isPending
    ? 'Cancelar convite pendente?'
    : 'Remover este membro da família?';
  if (confirm(msg)) {
    try {
      await firestoreAPI.removerMembroFamilia(id, isPending);
      ui.notify('Removido com sucesso!');
      await carregarMembrosFamiliaUI();
    } catch (e: any) {
      console.error(e);
      ui.notify('Erro ao remover.', 'error');
    }
  }
};

// Nova Função Global para Edição
(window as any).editarCartao = (
  id: string,
  nome: string,
  limite: number,
  diaFechamento: number,
  diaVencimento: number
) => {
  const modal = document.getElementById('modalCartao');
  const inputId = document.getElementById('cartaoId') as HTMLInputElement;
  const inputNome = document.getElementById('cartaoNome') as HTMLInputElement;
  const inputLimite = document.getElementById(
    'cartaoLimite'
  ) as HTMLInputElement;
  const inputFechamento = document.getElementById(
    'cartaoFechamento'
  ) as HTMLInputElement;
  const inputVencimento = document.getElementById(
    'cartaoVencimento'
  ) as HTMLInputElement;
  const title = document.getElementById('modalCartaoTitle');
  const btnSubmit = document.getElementById('btnSubmitCartao');

  if (modal) {
    // Preenche os campos
    if (inputId) inputId.value = id;
    if (inputNome) inputNome.value = nome;
    if (inputLimite) inputLimite.value = limite.toString();
    if (inputFechamento) inputFechamento.value = diaFechamento.toString();
    if (inputVencimento) inputVencimento.value = diaVencimento.toString();

    // Atualiza textos da UI para modo edição
    if (title)
      title.innerHTML =
        '<i class="fas fa-edit text-blue-500"></i> Editar Cartão';
    if (btnSubmit)
      btnSubmit.innerHTML =
        '<i class="fas fa-check mr-2"></i> Atualizar Cartão';

    modal.classList.add('open');
  }
};
