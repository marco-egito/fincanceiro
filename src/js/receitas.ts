/**
 * receitas.ts
 * Gestão de Receitas (Modular v10)
 * Correção: Adicionados listeners para abrir/fechar modal e fechamento automático ao salvar.
 */

import firestoreAPI from './firestore';
import { ui } from './ui';
import { Receita, UserProfile } from '../types';
import { auth, db } from './init-firebase';
import { doc, getDoc } from 'firebase/firestore';

let receitasUnsubscribe: (() => void) | null = null;

/**
 * Inicialização da Página de Receitas
 */
export async function initReceitas() {
  console.log('💰 Receitas: Inicializando módulo...');

  const form = document.getElementById('receitaForm') as HTMLFormElement;
  const filtroMes = document.getElementById(
    'receitaFiltroMes'
  ) as HTMLSelectElement;
  const filtroAno = document.getElementById(
    'receitaFiltroAno'
  ) as HTMLSelectElement;
  const filtroFamiliar = document.getElementById(
    'receitaFiltroFamiliar'
  ) as HTMLSelectElement;

  // Elementos do Modal
  const btnAbrir = document.getElementById('btnAbrirModalReceita');
  const btnFechar = document.getElementById('btnFecharModalReceita');
  const modal = document.getElementById('modalReceita');

  // 1. Popular Filtros
  popularAnosReceitas();

  // 2. Carregar Membros da Família
  await carregarFiltroFamiliar();

  const hoje = new Date();
  if (filtroMes && (!filtroMes.value || filtroMes.value === '')) {
    filtroMes.value = String(hoje.getMonth() + 1).padStart(2, '0');
  }

  // 3. Configurar Event Listeners de Formulário e Filtros
  if (form) {
    form.onsubmit = async (e: Event) => {
      e.preventDefault();
      await salvarNovaReceita();
    };
  }

  [filtroMes, filtroAno, filtroFamiliar].forEach((el) => {
    el?.addEventListener('change', () => ativarListenerReceitas());
  });

  // 4. Configurar Event Listeners do Modal (CORREÇÃO APLICADA AQUI)
  if (btnAbrir && modal) {
    btnAbrir.addEventListener('click', () => {
      modal.classList.add('open');
    });
  }

  if (btnFechar && modal) {
    btnFechar.addEventListener('click', () => {
      modal.classList.remove('open');
    });
  }

  // Fecha ao clicar no fundo escuro (overlay)
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('open');
      }
    });
  }

  // 5. Ativar carga inicial
  ativarListenerReceitas();
}

function popularAnosReceitas() {
  const selectAno = document.getElementById(
    'receitaFiltroAno'
  ) as HTMLSelectElement;
  if (!selectAno) return;
  selectAno.innerHTML = '';
  const anoAtual = new Date().getFullYear();
  for (let i = anoAtual - 2; i <= anoAtual + 2; i++) {
    const opt = new Option(i.toString(), i.toString());
    if (i === anoAtual) opt.selected = true;
    selectAno.add(opt);
  }
}

/**
 * Carrega os membros da família no select
 */
async function carregarFiltroFamiliar() {
  const user = auth.currentUser;
  if (!user) return;
  const select = document.getElementById(
    'receitaFiltroFamiliar'
  ) as HTMLSelectElement;
  if (!select) return;

  try {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    let optionsHtml = `<option value="${user.uid}">Minhas Receitas</option>`;
    let membrosIds = [user.uid];

    if (userDoc.exists()) {
      const data = userDoc.data() as UserProfile;
      if (data.connectedMembers && data.connectedMembers.length > 1) {
        membrosIds = data.connectedMembers;
        optionsHtml = ''; // Reseta para construir a lista completa

        // Busca detalhes de todos os membros
        const membrosDet = await firestoreAPI.getConnectedMembersDetails();

        membrosDet.forEach((m) => {
          const nome =
            m.uid === user.uid ? 'Eu' : m.name || m.displayName || 'Membro';
          optionsHtml += `<option value="${m.uid}">${nome}</option>`;
        });

        optionsHtml += `<option value="todos">🏠 Todos (Família)</option>`;
        select.dataset.allIds = JSON.stringify(membrosIds);
      }
    }
    select.innerHTML = optionsHtml;
    // Se houver família, seleciona "todos" por padrão, senão seleciona o próprio usuário
    if (membrosIds.length > 1) select.value = 'todos';
    else select.value = user.uid;
  } catch (error) {
    console.error('Erro ao carregar família:', error);
  }
}

/**
 * Ativa o listener em tempo real com filtro de membro
 */
function ativarListenerReceitas() {
  if (receitasUnsubscribe) receitasUnsubscribe();

  const mes = (document.getElementById('receitaFiltroMes') as HTMLSelectElement)
    .value;
  const ano = (document.getElementById('receitaFiltroAno') as HTMLSelectElement)
    .value;
  const filtroFamiliar = document.getElementById(
    'receitaFiltroFamiliar'
  ) as HTMLSelectElement;

  let uidAlvo: string | string[] = auth.currentUser?.uid || '';

  if (filtroFamiliar) {
    if (filtroFamiliar.value === 'todos') {
      uidAlvo = JSON.parse(filtroFamiliar.dataset.allIds || '[]');
    } else {
      uidAlvo = filtroFamiliar.value;
    }
  }

  const startDate = mes === 'todos' ? `${ano}-01-01` : `${ano}-${mes}-01`;
  const endDate = mes === 'todos' ? `${ano}-12-31` : `${ano}-${mes}-31`;

  // CORREÇÃO: Ordem dos parâmetros ajustada (start, end, callback, uid)
  receitasUnsubscribe = firestoreAPI.listenReceitas(
    startDate,
    endDate,
    (receitas: Receita[]) => {
      renderizarTabelaReceitas(receitas);
    },
    uidAlvo
  );
}

async function salvarNovaReceita() {
  const form = document.getElementById('receitaForm') as HTMLFormElement;
  const desc = (document.getElementById('recDesc') as HTMLInputElement).value;
  const valor = (document.getElementById('recValor') as HTMLInputElement).value;
  const data = (document.getElementById('recData') as HTMLInputElement).value;
  const categoria = (document.getElementById('recCat') as HTMLSelectElement)
    .value;

  try {
    await firestoreAPI.addReceita({
      descricao: desc,
      valor: parseFloat(valor),
      data: data,
      categoria: categoria,
    });
    form.reset();
    ui.notify('Receita adicionada com sucesso!');

    // Fecha o modal após sucesso
    const modal = document.getElementById('modalReceita');
    if (modal) modal.classList.remove('open');
  } catch (error) {
    console.error(error);
    ui.notify('Erro ao salvar receita.', 'error');
  }
}

function renderizarTabelaReceitas(lista: Receita[]) {
  const tbody = document.getElementById('receitasTableBody');
  const totalEl = document.getElementById('totalReceitasListagem');
  if (!tbody) return;

  let totalSoma = 0;

  tbody.innerHTML = lista
    .map((r) => {
      totalSoma += r.valor;
      return `
            <tr class="text-xs border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <td class="px-6 py-4 text-gray-500">${ui.formatDate(r.data)}</td>
                <td class="px-6 py-4 font-bold text-gray-800">${r.descricao}</td>
                <td class="px-6 py-4"><span class="bg-green-100 text-green-700 py-1 px-2 rounded-full text-[10px] font-bold uppercase">${r.categoria}</span></td>
                <td class="px-6 py-4 font-black text-green-600">${ui.formatCurrency(r.valor)}</td>
                <td class="px-6 py-4 text-right">
                    <button onclick="excluirReceita('${r.id}')" class="text-red-300 hover:text-red-500"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    })
    .join('');

  if (totalEl) totalEl.innerText = ui.formatCurrency(totalSoma);
}

(window as any).excluirReceita = async (id: string) => {
  if (confirm('Deseja realmente eliminar esta receita?')) {
    await firestoreAPI.deleteReceita(id);
  }
};
