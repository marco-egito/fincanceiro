import { collection, doc, query, where, orderBy, onSnapshot, writeBatch, serverTimestamp, getDocs, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';

export interface Despesa {
  id?: string;
  userId: string;
  descricao: string;
  valor: number;
  data: string;
  categoriaId: string;
  categoria?: string; // backwards compatibility
  cartaoId?: string;
  nomeCartao?: string;
  contaId?: string;
  nomeConta?: string;
  formaPagamento?: string;
  pago: boolean;
  status?: string; // backwards compatibility 'pago' | 'pendente'
  parcelaAtual?: number;
  totalParcelas?: number;
  compraId?: string;
}

export class DespesasRepository {
  private userId: string;

  constructor(userId: string) {
    if (!userId) throw new Error('Usuário é obrigatório para acessar as Despesas.');
    this.userId = userId;
  }

  // Ref de subcoleção LEGADA (Raiz do BD)
  private get collectionRef() {
    return collection(db, 'despesas');
  }

  listenDespesas(start: string, end: string, userIds: string[], callback: (data: Despesa[]) => void) {
    let qOps: any[] = [where('userId', 'in', userIds)];
    
    if (start !== 'all' && end !== 'all') {
       qOps.push(where('data', '>=', start));
       qOps.push(where('data', '<=', end));
    }
    
    qOps.push(orderBy('data', 'desc'));

    const q = query(this.collectionRef, ...qOps);

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Despesa);
      callback(data);
    });
  }

  async addDespesa(data: Partial<Despesa> & { parcelasPagas?: number }) {
    const batch = writeBatch(db);
    const valObj = Number(data.valor) || 0;
    const parc = Number(data.totalParcelas) || 1;
    const parcPagas = Number(data.parcelasPagas) || 0;

    const valP = valObj / parc;
    const isP = parc > 1;

    // Use current data string correctly
    const baseDate = new Date(`${data.data}T12:00:00`); 
    const cId = isP ? doc(this.collectionRef).id : undefined;

    for (let i = 0; i < parc; i++) {
      let d = new Date(baseDate);
      d.setMonth(baseDate.getMonth() + i);

      let statusParcela = data.status || 'pendente';
      let pagoParcela = data.pago || false;

      if (data.formaPagamento === 'cartao_credito') {
        if (i < parcPagas) {
          statusParcela = 'pago';
          pagoParcela = true;
        } else {
          statusParcela = 'pendente';
          pagoParcela = false;
        }
      }

      const newDoc = doc(this.collectionRef);
      // Ensure we don't save parcelasPagas explicitly if not in type
      const docPayload = { ...data };
      delete docPayload.parcelasPagas;

      batch.set(newDoc, {
        ...docPayload,
        userId: this.userId,
        descricao: data.descricao + (isP ? ` (${i + 1}/${parc})` : ''),
        valor: parseFloat(valP.toFixed(2)),
        data: d.toISOString().split('T')[0],
        status: statusParcela,
        pago: pagoParcela,
        parcelaAtual: i + 1,
        totalParcelas: parc,
        compraId: cId,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }

  async getDespesasPendentesCartao(cartaoId: string, startDate: string, endDate: string) {
    const q = query(
      this.collectionRef,
      where('userId', '==', this.userId),
      where('cartaoId', '==', cartaoId),
      where('pago', '==', false),
      where('data', '>=', startDate),
      where('data', '<=', endDate)
    );

    const snapshot = await getDocs(q);
    const docsArr: any[] = [];
    let total = 0;

    snapshot.forEach((d) => {
      const dbData = d.data();
      docsArr.push({ id: d.id, ...dbData, ref: d.ref });
      total += Number(dbData.valor) || 0;
    });

    return { docs: docsArr, total };
  }

  async pagarFaturaCartao(
    cartaoId: string,
    nomeCartao: string,
    mesReferencia: string,
    valorPago: number,
    valorTotalFatura: number,
    startDate: string,
    endDate: string
  ): Promise<void> {
    const batch = writeBatch(db);

    const { docs: pendentesDocs } = await this.getDespesasPendentesCartao(
      cartaoId,
      startDate,
      endDate
    );

    pendentesDocs.forEach((d: any) => {
      batch.update(d.ref, {
        pago: true,
        status: 'pago',
        dataPagamentoFatura: new Date().toISOString(),
      });
    });

    if (valorPago < valorTotalFatura) {
      const diferenca = valorTotalFatura - valorPago;
      const [ano, mes] = mesReferencia.split('-').map(Number);
      let dataProximoMes = new Date(ano, mes, 10);

      const newDoc = doc(this.collectionRef);
      batch.set(newDoc, {
        userId: this.userId,
        descricao: `Restante Fatura ${nomeCartao} (${mes}/${ano})`,
        categoriaId: 'dividas',
        categoria: 'dividas',
        formaPagamento: 'cartao_credito',
        cartaoId: cartaoId,
        nomeCartao: nomeCartao,
        valor: parseFloat(diferenca.toFixed(2)),
        data: dataProximoMes.toISOString().split('T')[0],
        status: 'pendente',
        pago: false,
        parcelaAtual: 1,
        totalParcelas: 1,
        observacao: 'Gerado automaticamente por pagamento parcial de fatura.',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }

  async deleteDespesa(id: string) {
     const docRef = doc(db, 'despesas', id);
     // Ideally check for compraId here for cascata if needed... 
     // For now just allow direct deletion.
     await deleteDoc(docRef);
  }

  // Novo método usando Firebase Functions para Exclusão Transacional em Cascata
  async deleteCascataBackend(compraId: string) {
    const functions = getFunctions();
    const excluirEmLote = httpsCallable(functions, 'gerenciarExclusaoCascata');
    
    const result = await excluirEmLote({ compraId, workspaceId: this.userId });
    return result;
  }
}
