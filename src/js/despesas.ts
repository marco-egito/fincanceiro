/**
 * despesas.ts
 * Gestão de Despesas - Exclusão de Parcelas em Lote
 */

import firestoreAPI from './firestore';
import { Despesa } from '../types';
import { auth, db } from './init-firebase';
import { doc, getDoc } from 'firebase/firestore';
import { UserProfile } from '../types';

let despesasUnsubscribe: (() => void) | null = null;
let faturaTotalAtual = 0;

export async function initDespesas() {
  console.log('💸 Despesas: Inicializando módulo e ouvintes...');

  const form = document.getElementById('despesaForm') as HTMLFormElement;
  const selectFormaPagamento = document.getElementById(
    'despForma'
  ) as HTMLSelectElement;
  const filtroMes = document.getElementById(
    'despesaFiltroMes'
  ) as HTMLSelectElement;
  const filtroAno = document.getElementById(
    'despesaFiltroAno'
  ) as HTMLSelectElement;
  const filtroFamiliar = document.getElementById(
    'despesaFiltroFamiliar'
  ) as HTMLSelectElement;

  const modal = document.getElementById('modalDespesa');
  const btnAbrir = document.getElementById('btnAbrirModalDespesa');
  const btnFechar = document.getElementById('btnFecharModalDespesa');

  const modalFatura = document.getElementById('modalFatura');
  const btnAbrirFatura = document.getElementById('btnAbrirModalFatura');
  const btnFecharFatura = document.getElementById('btnFecharModalFatura');
  const formFatura = document.getElementById('faturaForm') as HTMLFormElement;
  const inpFatMesAno = document.getElementById('fatMesAno') as HTMLInputElement;
  const selFatCartao = document.getElementById(
    'fatCartaoId'
  ) as HTMLSelectElement;
  const inpFatValor = document.getElementById(
    'fatValorPago'
  ) as HTMLInputElement;

  // Modal Nova Despesa
  if (modal && btnAbrir && btnFechar) {
    btnAbrir.addEventListener('click', () => modal.classList.add('open'));
    btnFechar.addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });
  }

  // Modal Fatura
  if (modalFatura && btnAbrirFatura && btnFecharFatura) {
    btnAbrirFatura.addEventListener('click', async () => {
      await carregarSelectCartoesFatura();

      const hoje = new Date();
      const mesStr = String(hoje.getMonth() + 1).padStart(2, '0');
      inpFatMesAno.value = `${hoje.getFullYear()}-${mesStr}`;

      modalFatura.classList.add('open');
      atualizarResumoFatura();
    });

    btnFecharFatura.addEventListener('click', () =>
      modalFatura.classList.remove('open')
    );
    modalFatura.addEventListener('click', (e) => {
      if (e.target === modalFatura) modalFatura.classList.remove('open');
    });

    selFatCartao?.addEventListener('change', atualizarResumoFatura);
    inpFatMesAno?.addEventListener('change', atualizarResumoFatura);

    inpFatValor?.addEventListener('input', () => {
      const val = parseFloat(inpFatValor.value) || 0;
      const aviso = document.getElementById('fatAvisoRotativo');
      const spanResto = document.getElementById('fatValorRestante');

      if (val < faturaTotalAtual && faturaTotalAtual > 0) {
        aviso?.classList.remove('hidden');
        if (spanResto)
          spanResto.innerText = (faturaTotalAtual - val).toFixed(2);
      } else {
        aviso?.classList.add('hidden');
      }
    });

    if (formFatura) {
      formFatura.onsubmit = async (e) => {
        e.preventDefault();
        await processarPagamentoFatura();
      };
    }
  }

  popularAnosDespesas();
  await carregarFiltroFamiliar();
  await carregarPessoasFormulario();

  const hoje = new Date();
  if (
    filtroMes &&
    (!filtroMes.value || filtroMes.value === '' || filtroMes.value === 'todos')
  ) {
    filtroMes.value = String(hoje.getMonth() + 1).padStart(2, '0');
  }

  await carregarSelectCartoes();

  if (selectFormaPagamento) {
    selectFormaPagamento.addEventListener('change', () => {
      const areaCartao = document.getElementById('areaConfigCartao');
      if (selectFormaPagamento.value === 'cartao_credito') {
        areaCartao?.classList.remove('hidden');
      } else {
        areaCartao?.classList.add('hidden');
      }
    });
  }

  if (form) {
    form.onsubmit = async (e: Event) => {
      e.preventDefault();
      await salvarNovaDespesa();
    };
  }

  [filtroMes, filtroAno, filtroFamiliar].forEach((el) => {
    el?.addEventListener('change', () => ativarListenerDespesas());
  });

  ativarListenerDespesas();
}

async function carregarSelectCartoesFatura() {
  const select = document.getElementById('fatCartaoId') as HTMLSelectElement;
  if (!select) return;

  const cartoes = await firestoreAPI.getCartoes();
  select.innerHTML =
    '<option value="">Selecione...</option>' +
    cartoes
      .map(
        (c) =>
          `<option value="${c.id}" data-nome="${c.nome}" data-dia-fechamento="${c.diaFechamento}">${c.nome}</option>`
      )
      .join('');
}

async function atualizarResumoFatura() {
  const selCartao = document.getElementById('fatCartaoId') as HTMLSelectElement;
  const inpMes = document.getElementById('fatMesAno') as HTMLInputElement;
  const elTotal = document.getElementById('fatTotalCalculado');
  const elDetalhe = document.getElementById('fatDetalhePeriodo');
  const inpValor = document.getElementById('fatValorPago') as HTMLInputElement;

  if (!selCartao.value || !inpMes.value) {
    if (elTotal) elTotal.innerText = 'R$ 0,00';
    faturaTotalAtual = 0;
    return;
  }

  const optCartao = selCartao.options[selCartao.selectedIndex];
  const diaFechamento =
    parseInt(optCartao.getAttribute('data-dia-fechamento') || '1') || 1;
  const [ano, mes] = inpMes.value.split('-').map(Number);

  let startDate = '';
  let endDate = '';

  if (diaFechamento > 1) {
    const dtInicio = new Date(ano, mes - 2, diaFechamento + 1);
    const dtFim = new Date(ano, mes - 1, diaFechamento);

    startDate = dtInicio.toISOString().split('T')[0];
    endDate = dtFim.toISOString().split('T')[0];
  } else {
    startDate = `${ano}-${String(mes).padStart(2, '0')}-01`;
    endDate = `${ano}-${String(mes).padStart(2, '0')}-31`;
  }

  if (elDetalhe)
    elDetalhe.innerText = `Período: ${startDate.split('-').reverse().join('/')} até ${endDate.split('-').reverse().join('/')}`;

  try {
    // CORREÇÃO: Removido o argumento 'inpMes.value' para coincidir com a assinatura da API
    const res = await firestoreAPI.getDespesasPendentesCartao(
      selCartao.value,
      startDate,
      endDate
    );
    faturaTotalAtual = res.total;

    if (elTotal)
      elTotal.innerText = faturaTotalAtual.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      });
    if (inpValor) inpValor.value = faturaTotalAtual.toFixed(2);
  } catch (err) {
    console.error(err);
  }
}

async function processarPagamentoFatura() {
  const selCartao = document.getElementById('fatCartaoId') as HTMLSelectElement;
  const inpMes = document.getElementById('fatMesAno') as HTMLInputElement;
  const inpValor = document.getElementById('fatValorPago') as HTMLInputElement;

  if (!selCartao.value || !inpMes.value || !inpValor.value) {
    alert('Preencha todos os campos.');
    return;
  }

  const valorPago = parseFloat(inpValor.value);
  const optCartao = selCartao.options[selCartao.selectedIndex];
  const nomeCartao = optCartao.text;
  const diaFechamento =
    parseInt(optCartao.getAttribute('data-dia-fechamento') || '1') || 1;
  const [ano, mes] = inpMes.value.split('-').map(Number);

  let startDate = '';
  let endDate = '';

  if (diaFechamento > 1) {
    const dtInicio = new Date(ano, mes - 2, diaFechamento + 1);
    const dtFim = new Date(ano, mes - 1, diaFechamento);
    startDate = dtInicio.toISOString().split('T')[0];
    endDate = dtFim.toISOString().split('T')[0];
  } else {
    startDate = `${ano}-${String(mes).padStart(2, '0')}-01`;
    endDate = `${ano}-${String(mes).padStart(2, '0')}-31`;
  }

  if (valorPago <= 0) {
    alert('Valor inválido.');
    return;
  }

  if (
    confirm(
      `Confirma o pagamento de R$ ${valorPago.toFixed(2)} referente à fatura de ${nomeCartao}?`
    )
  ) {
    try {
      await firestoreAPI.pagarFaturaCartao(
        selCartao.value,
        nomeCartao,
        inpMes.value,
        valorPago,
        faturaTotalAtual,
        startDate,
        endDate
      );

      alert('Pagamento processado com sucesso!');
      document.getElementById('modalFatura')?.classList.remove('open');
      ativarListenerDespesas();
    } catch (err) {
      console.error(err);
      alert('Erro ao processar pagamento.');
    }
  }
}

function popularAnosDespesas() {
  const selectAno = document.getElementById(
    'despesaFiltroAno'
  ) as HTMLSelectElement;
  if (!selectAno) return;
  selectAno.innerHTML = '<option value="todos">Todos os anos</option>';
  const anoAtual = new Date().getFullYear();
  for (let i = anoAtual - 2; i <= anoAtual + 2; i++) {
    const opt = new Option(i.toString(), i.toString());
    if (i === anoAtual) opt.selected = true;
    selectAno.add(opt);
  }
}

async function carregarFiltroFamiliar() {
  const user = auth.currentUser;
  if (!user) return;
  const select = document.getElementById(
    'despesaFiltroFamiliar'
  ) as HTMLSelectElement;
  if (!select) return;
  try {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    let optionsHtml = `<option value="${user.uid}">Minhas Despesas</option>`;
    let membrosIds = [user.uid];
    if (userDoc.exists()) {
      const data = userDoc.data() as UserProfile;
      if (data.connectedMembers && data.connectedMembers.length > 1) {
        membrosIds = data.connectedMembers;
        optionsHtml = '';
        const membrosDet = await firestoreAPI.getConnectedMembersDetails();
        membrosDet.forEach((m) => {
          const nome =
            m.uid === user.uid ? 'Eu' : m.name || m.displayName || 'Membro';
          optionsHtml += `<option value="${m.uid}">${nome}</option>`;
        });
        optionsHtml += `<option value="todos">Família</option>`;
        select.dataset.allIds = JSON.stringify(membrosIds);
      }
    }
    select.innerHTML = optionsHtml;
    if (membrosIds.length > 1) select.value = 'todos';
    else select.value = user.uid;
  } catch (error) {
    console.error('Erro ao carregar família:', error);
  }
}

async function carregarPessoasFormulario() {
  const user = auth.currentUser;
  if (!user) return;
  const select = document.getElementById('despPessoa') as HTMLSelectElement;
  if (!select) return;
  try {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    let optionsHtml = `<option value="${user.uid}">Eu</option>`;
    if (userDoc.exists()) {
      const data = userDoc.data() as UserProfile;
      if (data.connectedMembers && data.connectedMembers.length > 1) {
        const membrosDet = await firestoreAPI.getConnectedMembersDetails();
        optionsHtml = '';
        membrosDet.forEach((m) => {
          const nome =
            m.uid === user.uid ? 'Eu' : m.name || m.displayName || 'Membro';
          optionsHtml += `<option value="${m.uid}">${nome}</option>`;
        });
      }
    }
    select.innerHTML = optionsHtml;
    select.value = user.uid;
  } catch (error) {
    console.error('Erro ao carregar pessoas no formulário:', error);
  }
}

async function carregarSelectCartoes() {
  const selectCartao = document.getElementById(
    'despCartaoId'
  ) as HTMLSelectElement;
  if (!selectCartao) return;
  const cartoes = await firestoreAPI.getCartoes();
  selectCartao.innerHTML =
    cartoes
      .map(
        (c) =>
          `<option value="${c.id}" data-nome="${c.nome}" data-dia-fechamento="${c.diaFechamento}">${c.nome}</option>`
      )
      .join('') || '<option value="">Nenhum cartão cadastrado</option>';
}

function ativarListenerDespesas() {
  if (despesasUnsubscribe) despesasUnsubscribe();
  const selectMes = document.getElementById(
    'despesaFiltroMes'
  ) as HTMLSelectElement;
  const selectAno = document.getElementById(
    'despesaFiltroAno'
  ) as HTMLSelectElement;
  const selectFamilia = document.getElementById(
    'despesaFiltroFamiliar'
  ) as HTMLSelectElement;
  if (!selectMes || !selectAno) return;
  const mes = selectMes.value;
  const ano = selectAno.value;
  let uidAlvo: string | string[] = auth.currentUser?.uid || '';
  if (selectFamilia) {
    if (selectFamilia.value === 'todos') {
      uidAlvo = JSON.parse(selectFamilia.dataset.allIds || '[]');
    } else {
      uidAlvo = selectFamilia.value;
    }
  }
  let startDate = '';
  let endDate = '';
  if (ano === 'todos') {
    startDate = '2000-01-01';
    endDate = '2100-12-31';
  } else {
    startDate = mes === 'todos' ? `${ano}-01-01` : `${ano}-${mes}-01`;
    endDate = mes === 'todos' ? `${ano}-12-31` : `${ano}-${mes}-31`;
  }
  despesasUnsubscribe = firestoreAPI.listenDespesas(
    startDate,
    endDate,
    (despesas: Despesa[]) => {
      renderizarTabelaDespesas(despesas);
    },
    uidAlvo
  );
}

async function salvarNovaDespesa() {
  const form = document.getElementById('despesaForm') as HTMLFormElement;
  const desc = (document.getElementById('despDesc') as HTMLInputElement).value;
  const valor = (document.getElementById('despValor') as HTMLInputElement)
    .value;
  const data = (document.getElementById('despData') as HTMLInputElement).value;
  const categoria = (document.getElementById('despCat') as HTMLSelectElement)
    .value;
  const forma = (document.getElementById('despForma') as HTMLSelectElement)
    .value;
  const status = (document.getElementById('despStatus') as HTMLSelectElement)
    .value;
  const selectPessoa = document.getElementById(
    'despPessoa'
  ) as HTMLSelectElement;
  const pessoaId = selectPessoa ? selectPessoa.value : auth.currentUser?.uid;
  const cartaoSelect = document.getElementById(
    'despCartaoId'
  ) as HTMLSelectElement;
  const qtdParcelas = (
    document.getElementById('despParcelas') as HTMLInputElement
  ).value;
  const parcelasPagasInput = document.getElementById(
    'despParcelasPagas'
  ) as HTMLInputElement;

  if (!auth.currentUser) {
    alert('Usuário não autenticado.');
    return;
  }

  const dados: any = {
    userId: auth.currentUser.uid,
    pessoa: pessoaId,
    descricao: desc,
    valor: parseFloat(valor),
    data: data,
    categoria: categoria,
    formaPagamento: forma,
    status: status,
    pago: status === 'pago',
  };

  if (forma === 'cartao_credito') {
    const cartaoOpt = cartaoSelect.options[cartaoSelect.selectedIndex];
    dados.cartaoId = cartaoSelect.value;
    dados.nomeCartao = cartaoOpt
      ? cartaoOpt.getAttribute('data-nome')
      : 'Cartão';
    const diaFechamentoAttr = cartaoOpt
      ? cartaoOpt.getAttribute('data-dia-fechamento')
      : null;
    dados.diaFechamento = diaFechamentoAttr
      ? parseInt(diaFechamentoAttr)
      : null;
    dados.qtdParcelas = parseInt(qtdParcelas) || 1;
    dados.parcelasPagas = parcelasPagasInput
      ? parseInt(parcelasPagasInput.value) || 0
      : 0;
  }

  try {
    await firestoreAPI.addDespesa(dados);
    form.reset();
    document.getElementById('areaConfigCartao')?.classList.add('hidden');
    const inputData = document.getElementById('despData') as HTMLInputElement;
    if (inputData) inputData.valueAsDate = new Date();
    if (selectPessoa && auth.currentUser)
      selectPessoa.value = auth.currentUser.uid;
    if (parcelasPagasInput) parcelasPagasInput.value = '0';
    const modal = document.getElementById('modalDespesa');
    if (modal) modal.classList.remove('open');
  } catch (error) {
    console.error('Erro ao salvar despesa:', error);
    alert('Erro ao guardar dados.');
  }
}

function renderizarTabelaDespesas(lista: Despesa[]) {
  const tbody = document.getElementById('despesasTableBody');
  const totalEl = document.getElementById('totalDespesasListagem');
  if (!tbody) return;
  let totalSoma = 0;
  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-6 py-8 text-center text-gray-400 text-sm"><i class="fas fa-search mb-2 text-xl"></i><br>Nenhuma despesa encontrada para este período.</td></tr>`;
    if (totalEl) totalEl.innerText = 'R$ 0,00';
    return;
  }
  tbody.innerHTML = lista
    .map((d) => {
      totalSoma += d.valor;
      const dataFormatada = d.data.split('-').reverse().join('/');
      const badgeStatus = d.pago
        ? '<span class="px-2 py-1 bg-green-100 text-green-700 rounded-full text-[10px] font-bold">PAGO</span>'
        : '<span class="px-2 py-1 bg-red-100 text-red-700 rounded-full text-[10px] font-bold">PENDENTE</span>';
      const labelPagamento =
        d.formaPagamento === 'cartao_credito'
          ? 'Cartão de Crédito'
          : d.formaPagamento === 'vista'
            ? 'À Vista'
            : d.formaPagamento;
      const qtdParcelas = d.totalParcelas || 1;

      return `<tr class="text-xs border-b border-gray-50 hover:bg-gray-50 transition-colors">
        <td class="px-6 py-4 text-gray-500">${dataFormatada}</td>
        <td class="px-6 py-4 font-bold text-gray-800">${d.descricao}${d.totalParcelas && d.totalParcelas > 1 ? `<br><span class="text-[9px] text-blue-500 font-normal">Parcela ${d.parcelaAtual}/${d.totalParcelas}</span>` : ''}</td>
        <td class="px-6 py-4"><span class="text-[10px] text-gray-400 uppercase font-medium">${labelPagamento}</span>${d.nomeCartao ? `<br><span class="text-[10px] font-bold text-blue-900">${d.nomeCartao}</span>` : ''}</td>
        <td class="px-6 py-4 font-black text-red-600">${d.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
        <td class="px-6 py-4 text-center">${badgeStatus}</td>
        <td class="px-6 py-4 text-right"><div class="flex justify-end gap-2">${!d.pago ? `<button onclick="marcarComoPago('${d.id}')" class="text-green-500 hover:text-green-700" title="Marcar como Pago"><i class="fas fa-check-circle"></i></button>` : ''}<button onclick="excluirDespesa('${d.id}', ${qtdParcelas})" class="text-red-300 hover:text-red-500"><i class="fas fa-trash"></i></button></div></td>
    </tr>`;
    })
    .join('');
  if (totalEl)
    totalEl.innerText = totalSoma.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
}

(window as any).marcarComoPago = async (id: string) => {
  try {
    await firestoreAPI.updateDespesa(id, { pago: true, status: 'pago' });
  } catch (err) {
    console.error(err);
  }
};

(window as any).excluirDespesa = async (
  id: string,
  qtdParcelas: number = 1
) => {
  let mensagem = 'Deseja eliminar este registo?';

  if (qtdParcelas > 1) {
    mensagem = `Esta despesa faz parte de um parcelamento (${qtdParcelas}x).\nDeseja excluir TODAS as parcelas deste lançamento?`;
  }

  if (confirm(mensagem)) {
    await firestoreAPI.deleteDespesa(id);
  }
};
