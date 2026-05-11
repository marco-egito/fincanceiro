import {
  collection,
  deleteDoc,
  DocumentReference,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  serverTimestamp,
  startAfter,
  where,
} from 'firebase/firestore';
import { db, functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import { addMonthsToIsoDate, todayIsoDate } from '../../utils/date';
import { commitInChunks } from '../../utils/firestoreBatch';
import { clampPageSize, PageRequest, PageResult } from './pagination';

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

interface DespesaPendenteCartao extends Despesa {
  ref: DocumentReference;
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

  private buildQueryConstraints(start: string, end: string, userIds: string[]): QueryConstraint[] {
    const effectiveUserIds = userIds.length ? userIds : [this.userId];
    const qOps: QueryConstraint[] = [where('userId', 'in', effectiveUserIds)];

    if (start !== 'all' && end !== 'all') {
      qOps.push(where('data', '>=', start));
      qOps.push(where('data', '<=', end));
    }

    qOps.push(orderBy('data', 'desc'));
    return qOps;
  }

  listenDespesas(start: string, end: string, userIds: string[], callback: (data: Despesa[]) => void) {
    const q = query(this.collectionRef, ...this.buildQueryConstraints(start, end, userIds));

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Despesa);
      callback(data);
    });
  }

  async getDespesasPage({
    start,
    end,
    userIds,
    pageSize,
    cursor = null,
  }: PageRequest): Promise<PageResult<Despesa>> {
    const safePageSize = clampPageSize(pageSize);
    const qOps = [...this.buildQueryConstraints(start, end, userIds)];

    if (cursor) {
      qOps.push(startAfter(cursor));
    }

    qOps.push(limit(safePageSize + 1));

    const snapshot = await getDocs(query(this.collectionRef, ...qOps));
    const hasNextPage = snapshot.docs.length > safePageSize;
    const visibleDocs = snapshot.docs.slice(0, safePageSize);

    return {
      items: visibleDocs.map((docSnapshot) => ({ id: docSnapshot.id, ...docSnapshot.data() }) as Despesa),
      hasNextPage,
      nextCursor: hasNextPage ? visibleDocs[visibleDocs.length - 1] ?? null : null,
      pageSize: safePageSize,
    };
  }

  async addDespesa(data: Partial<Despesa> & { parcelasPagas?: number }) {
    const valObj = Number(data.valor) || 0;
    const parc = Number(data.totalParcelas) || 1;
    const parcPagas = Number(data.parcelasPagas) || 0;

    const valP = valObj / parc;
    const isP = parc > 1;
    const baseDate = data.data || todayIsoDate();
    const cId = isP ? doc(this.collectionRef).id : undefined;
    const parcelas = Array.from({ length: parc }, (_, index) => {
      let statusParcela = data.status || 'pendente';
      let pagoParcela = data.pago || false;

      if (data.formaPagamento === 'cartao_credito') {
        if (index < parcPagas) {
          statusParcela = 'pago';
          pagoParcela = true;
        } else {
          statusParcela = 'pendente';
          pagoParcela = false;
        }
      }

      const newDoc = doc(this.collectionRef);
      const docPayload = { ...data };
      delete docPayload.parcelasPagas;

      return {
        ref: newDoc,
        payload: {
          ...docPayload,
          userId: this.userId,
          descricao: `${data.descricao}${isP ? ` (${index + 1}/${parc})` : ''}`,
          valor: parseFloat(valP.toFixed(2)),
          data: addMonthsToIsoDate(baseDate, index),
          status: statusParcela,
          pago: pagoParcela,
          parcelaAtual: index + 1,
          totalParcelas: parc,
          compraId: cId,
          createdAt: serverTimestamp(),
        },
      };
    });

    await commitInChunks(db, parcelas, (batch, parcela) => {
      batch.set(parcela.ref, parcela.payload);
    });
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
    const docsArr: DespesaPendenteCartao[] = [];
    let total = 0;

    snapshot.forEach((d) => {
      const dbData = d.data() as Despesa;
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
    const processarFatura = httpsCallable(functions, 'pagarFaturaCartao');
    await processarFatura({
      cartaoId,
      nomeCartao,
      mesReferencia,
      valorPago,
      valorTotalFatura,
      startDate,
      endDate,
      ownerUserId: this.userId,
    });
  }

  async deleteDespesa(id: string) {
     const docRef = doc(db, 'despesas', id);
     const snapshot = await getDoc(docRef);

     if (!snapshot.exists()) {
       return;
     }

     const despesa = snapshot.data() as Despesa;

     if (despesa.compraId && (despesa.totalParcelas || 0) > 1) {
       await this.deleteCascataBackend({
         compraId: despesa.compraId,
         ownerUserId: despesa.userId,
         parcelaAtual: despesa.parcelaAtual ?? 1,
       });
       return;
     }

     await deleteDoc(docRef);
  }

  // Novo método usando Firebase Functions para Exclusão Transacional em Cascata
  async deleteCascataBackend(data: { compraId: string; ownerUserId: string; parcelaAtual: number }) {
    const excluirEmLote = httpsCallable(functions, 'gerenciarExclusaoCascata');
    const result = await excluirEmLote(data);
    return result;
  }
}
