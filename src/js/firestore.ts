/**
 * firestore.ts
 * Camada de Dados Modular - Exclusão em Lote (Cascade Delete) para Parcelamentos
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  Unsubscribe,
  arrayUnion,
  arrayRemove,
  deleteField,
} from 'firebase/firestore';
import { db, auth } from './init-firebase';
import { Cartao, UserProfile, CotacaoCache } from '../types';

function gerarCorDinamica(): string {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue}, 75%, 40%)`;
}

const firestoreAPI = {
  // --- USER PROFILE ---
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const userDoc = await getDoc(doc(db, 'users', uid));
    return userDoc.exists() ? (userDoc.data() as UserProfile) : null;
  },

  async updateUserProfile(dados: Partial<UserProfile>): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Utilizador não autenticado.');
    await updateDoc(doc(db, 'users', uid), {
      ...dados,
      updatedAt: serverTimestamp(),
    });
  },

  // --- FAMÍLIA ---
  async adicionarMembroFamilia(
    email: string,
    role: string,
    permissoes?: any
  ): Promise<string> {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Auth required');
    const uid = currentUser.uid;
    const name = currentUser.displayName || 'Alguém';

    const safePermissoes = permissoes || {
      receitas: true,
      despesas: true,
      investimentos: true,
    };

    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('email', '==', email));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      const qInvite = query(
        collection(db, 'invites'),
        where('toEmail', '==', email),
        where('fromUid', '==', uid)
      );
      const snapInvite = await getDocs(qInvite);
      if (!snapInvite.empty) throw new Error('Convite já enviado.');

      await addDoc(collection(db, 'invites'), {
        toEmail: email,
        fromUid: uid,
        fromName: name,
        role: role,
        permissions: safePermissoes,
        status: 'pending',
        createdAt: serverTimestamp(),
        emailSent: false,
      });

      await updateDoc(doc(db, 'users', uid), {
        pendingInvites: arrayUnion({
          email,
          role,
          date: new Date().toISOString(),
        }),
      });
      return 'pending';
    }

    const usuarioConvidado = snapshot.docs[0];
    const uidConvidado = usuarioConvidado.id;
    if (uidConvidado === uid) throw new Error('Auto-convite inválido.');

    await updateDoc(doc(db, 'users', uid), {
      connectedMembers: arrayUnion(uidConvidado),
      [`familyRoles.${uidConvidado}`]: role,
      [`familyPermissions.${uidConvidado}`]: safePermissoes,
    });

    await updateDoc(doc(db, 'users', uidConvidado), {
      connectedMembers: arrayUnion(uid),
      [`familyRoles.${uid}`]: 'Familiar',
    });

    return 'linked';
  },

  async updateSharingPermissions(
    targetUid: string,
    permissoes: any
  ): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    await updateDoc(doc(db, 'users', uid), {
      [`familyPermissions.${targetUid}`]: permissoes,
    });
  },

  async checkAndAcceptInvites(
    userEmail: string,
    userUid: string
  ): Promise<{
    accepted: boolean;
    inviterName?: string;
    inviterUid?: string;
  }> {
    const q = query(
      collection(db, 'invites'),
      where('toEmail', '==', userEmail)
    );
    const snapshot = await getDocs(q);

    if (snapshot.empty) return { accepted: false };

    const batch = writeBatch(db);
    let lastInviteData: any = {};

    snapshot.docs.forEach((d) => {
      const invite = d.data();
      lastInviteData = invite;

      const invitePerms = invite.permissions || {
        receitas: true,
        despesas: true,
        investimentos: true,
      };

      const ownerRef = doc(db, 'users', invite.fromUid);
      batch.update(ownerRef, {
        connectedMembers: arrayUnion(userUid),
        [`familyRoles.${userUid}`]: invite.role,
        [`familyPermissions.${userUid}`]: invitePerms,
      });

      const newUserRef = doc(db, 'users', userUid);
      batch.update(newUserRef, {
        connectedMembers: arrayUnion(invite.fromUid),
        [`familyRoles.${invite.fromUid}`]: 'Familiar',
      });

      batch.delete(d.ref);
    });

    await batch.commit();

    return {
      accepted: true,
      inviterName: lastInviteData.fromName,
      inviterUid: lastInviteData.fromUid,
    };
  },

  async removerMembroFamilia(
    uidMembro: string,
    isPending: boolean = false
  ): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    if (isPending || uidMembro.includes('@')) {
      const userDoc = await getDoc(doc(db, 'users', uid));
      const pendentes = userDoc.data()?.pendingInvites || [];
      const novosPendentes = pendentes.filter(
        (p: any) => p.email !== uidMembro
      );
      await updateDoc(doc(db, 'users', uid), {
        pendingInvites: novosPendentes,
      });

      const q = query(
        collection(db, 'invites'),
        where('toEmail', '==', uidMembro),
        where('fromUid', '==', uid)
      );
      const snaps = await getDocs(q);
      snaps.forEach(async (d) => await deleteDoc(d.ref));
      return;
    }

    await updateDoc(doc(db, 'users', uid), {
      connectedMembers: arrayRemove(uidMembro),
      [`familyRoles.${uidMembro}`]: deleteField(),
      [`familyPermissions.${uidMembro}`]: deleteField(),
    });

    try {
      await updateDoc(doc(db, 'users', uidMembro), {
        connectedMembers: arrayRemove(uid),
        [`familyRoles.${uid}`]: deleteField(),
        [`familyPermissions.${uid}`]: deleteField(),
      });
    } catch (e) {
      console.warn('Reverso falhou', e);
    }
  },

  async getConnectedMembersDetails(): Promise<any[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];

    const userDoc = await getDoc(doc(db, 'users', uid));
    const data = userDoc.data();

    const ids = data?.connectedMembers || [];
    const roles = data?.familyRoles || {};
    const pending = data?.pendingInvites || [];

    const eu = {
      uid: uid,
      name: data?.name || 'Eu',
      email: data?.email,
      role: 'Você',
      status: 'me',
      photoURL: data?.photoURL,
    };
    let membrosReais: any[] = [];

    if (ids.length > 0) {
      const q = query(collection(db, 'users'), where('uid', 'in', ids));
      const snap = await getDocs(q);
      membrosReais = snap.docs
        .filter((d) => d.id !== uid)
        .map((d) => ({
          ...d.data(),
          uid: d.id,
          role: roles[d.id] || 'Familiar',
          status: 'ativo',
        }));
    }

    const membrosPendentes = pending.map((p: any) => ({
      uid: p.email,
      name: 'Convidado (Pendente)',
      email: p.email,
      role: p.role,
      status: 'pendente',
      photoURL: null,
    }));

    return [eu, ...membrosReais, ...membrosPendentes];
  },

  // --- CARTÕES ---
  async getCartoes(): Promise<Cartao[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    const q = query(collection(db, 'cartoes'), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Cartao);
  },

  async addCartao(dados: Partial<Cartao>): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Utilizador não autenticado.');
    const corCartao = dados.cor || gerarCorDinamica();
    await addDoc(collection(db, 'cartoes'), {
      ...dados,
      cor: corCartao,
      userId: uid,
      createdAt: serverTimestamp(),
    });
  },

  async updateCartao(id: string, dados: any): Promise<void> {
    if (dados.hasOwnProperty('limite'))
      dados.limite = parseFloat(dados.limite) || 0;
    await updateDoc(doc(db, 'cartoes', id), dados);
  },

  listenCartoes(
    callback: (data: Cartao[]) => void,
    uid?: string | string[]
  ): Unsubscribe {
    const setupListener = (uids: string | string[]) => {
      const q = query(
        collection(db, 'cartoes'),
        where('userId', Array.isArray(uids) ? 'in' : '==', uids)
      );
      return onSnapshot(q, (snap) =>
        callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Cartao))
      );
    };

    if (uid) return setupListener(uid);
    else {
      const currentUid = auth.currentUser?.uid;
      if (!currentUid) return () => {};
      let internalUnsub: Unsubscribe = () => {};
      getDoc(doc(db, 'users', currentUid)).then((userDoc) => {
        let uids: string[] = [currentUid];
        if (userDoc.exists()) {
          const data = userDoc.data();
          if (data.connectedMembers) uids = data.connectedMembers;
        }
        internalUnsub = setupListener(uids);
      });
      return () => {
        internalUnsub();
      };
    }
  },

  async calcularGastoAtualCartao(cartaoId: string): Promise<number> {
    try {
      const q = query(
        collection(db, 'despesas'),
        where('cartaoId', '==', cartaoId),
        where('pago', '==', false)
      );
      const snap = await getDocs(q);
      let total = 0;
      snap.forEach((doc) => {
        total += Number(doc.data().valor) || 0;
      });
      return total;
    } catch (e) {
      return 0;
    }
  },

  async deleteCartao(id: string): Promise<void> {
    await deleteDoc(doc(db, 'cartoes', id));
  },

  // --- RECEITAS ---
  async addReceita(data: any): Promise<string> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Auth required');
    const docRef = await addDoc(collection(db, 'receitas'), {
      ...data,
      userId: uid,
      valor: parseFloat(data.valor),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },

  listenReceitas(
    start: string,
    end: string,
    cb: (d: any[]) => void,
    uid?: string | string[]
  ): Unsubscribe {
    const currentUid = auth.currentUser?.uid;
    const targetUid = uid || currentUid;
    const q = query(
      collection(db, 'receitas'),
      where('data', '>=', start),
      where('data', '<=', end),
      where('userId', Array.isArray(targetUid) ? 'in' : '==', targetUid),
      orderBy('data', 'desc')
    );
    return onSnapshot(q, (s) =>
      cb(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  },

  async deleteReceita(id: string): Promise<void> {
    await deleteDoc(doc(db, 'receitas', id));
  },

  async updateReceita(id: string, d: any): Promise<void> {
    if (d.valor) d.valor = parseFloat(d.valor);
    await updateDoc(doc(db, 'receitas', id), d);
  },

  // --- DESPESAS (DELETE COM LOGICA DE PARCELAS) ---

  async getDespesasPendentesCartao(
    cartaoId: string,
    startDate: string,
    endDate: string
  ): Promise<{ docs: any[]; total: number }> {
    console.group(
      '🔍 DEBUG FATURA - getDespesasPendentesCartao (Range Estrito)'
    );
    console.log(`💳 Cartão ID: ${cartaoId}`);
    console.log(`📅 Range Fatura: ${startDate} até ${endDate}`);

    const q = query(
      collection(db, 'despesas'),
      where('cartaoId', '==', cartaoId),
      where('pago', '==', false),
      where('data', '>=', startDate),
      where('data', '<=', endDate)
    );

    const snapshot = await getDocs(q);
    const despesasMap = new Map();

    snapshot.forEach((d) => {
      const data = d.data();
      console.log(
        `✅ [Range] Item: ${data.descricao} | Data: ${data.data} | Valor: ${data.valor}`
      );
      despesasMap.set(d.id, { id: d.id, ...data, ref: d.ref });
    });

    let total = 0;
    const docs = Array.from(despesasMap.values());
    docs.forEach((d) => {
      total += parseFloat(d.valor) || 0;
    });

    console.log(`💰 TOTAL FINAL: ${total.toFixed(2)}`);
    console.groupEnd();

    return { docs, total };
  },

  async pagarFaturaCartao(
    cartaoId: string,
    nomeCartao: string,
    mesReferencia: string,
    valorPago: number,
    valorTotalFatura: number,
    startDate: string,
    endDate: string
  ): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Auth required');

    const batch = writeBatch(db);

    const { docs } = await this.getDespesasPendentesCartao(
      cartaoId,
      startDate,
      endDate
    );

    docs.forEach((d: any) => {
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

      const newDoc = doc(collection(db, 'despesas'));
      batch.set(newDoc, {
        userId: uid,
        descricao: `Restante Fatura ${nomeCartao} (${mes}/${ano})`,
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
  },

  async addDespesa(data: any): Promise<void> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Auth required');
    const batch = writeBatch(db);
    const colRef = collection(db, 'despesas');

    const val = parseFloat(data.valor);
    const parc = parseInt(data.qtdParcelas) || 1;
    const parcPagas = parseInt(data.parcelasPagas) || 0;

    const valP = val / parc;
    const isP = parc > 1;

    const base = new Date(data.data + 'T12:00:00');
    // Gera um ID para o grupo de compras (se for parcelado)
    const cId = isP ? doc(collection(db, 'despesas')).id : null;

    for (let i = 0; i < parc; i++) {
      let d = new Date(base);
      d.setMonth(base.getMonth() + i);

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

      const newDoc = doc(colRef);
      batch.set(newDoc, {
        userId: uid,
        descricao: data.descricao + (isP ? ` (${i + 1}/${parc})` : ''),
        categoria: data.categoria,
        pessoa: data.pessoa,
        formaPagamento: data.formaPagamento || 'vista',
        cartaoId: data.cartaoId || null,
        nomeCartao: data.nomeCartao || null,
        valor: parseFloat(valP.toFixed(2)),
        data: d.toISOString().split('T')[0],
        status: statusParcela,
        pago: pagoParcela,
        parcelaAtual: i + 1,
        totalParcelas: parc,
        compraId: cId, // ID do grupo
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  },

  listenDespesas(
    start: string,
    end: string,
    cb: (d: any[]) => void,
    uid?: string | string[]
  ): Unsubscribe {
    const currentUid = auth.currentUser?.uid;
    const targetUid = uid || currentUid;
    const q = query(
      collection(db, 'despesas'),
      where('data', '>=', start),
      where('data', '<=', end),
      where('userId', Array.isArray(targetUid) ? 'in' : '==', targetUid)
    );
    return onSnapshot(q, (s) =>
      cb(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  },

  // --- NOVA FUNÇÃO DE EXCLUSÃO (Gerencia Parcelas) ---
  async deleteDespesa(id: string): Promise<void> {
    // 1. Busca a despesa para ver se é parte de um grupo (parcelamento)
    const docRef = doc(db, 'despesas', id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return;

    const data = docSnap.data();

    // 2. Se tiver compraId e for parcelado, apaga TODAS as parcelas do grupo
    if (data.compraId && data.totalParcelas > 1) {
      console.log(`🗑️ Excluindo grupo de despesas: ${data.compraId}`);
      const batch = writeBatch(db);

      const q = query(
        collection(db, 'despesas'),
        where('compraId', '==', data.compraId)
      );
      const snapshot = await getDocs(q);

      snapshot.forEach((d) => {
        batch.delete(d.ref);
      });

      await batch.commit();
    } else {
      // 3. Caso contrário, apaga só o documento individual
      console.log(`🗑️ Excluindo despesa única: ${id}`);
      await deleteDoc(docRef);
    }
  },

  async updateDespesa(id: string, d: any): Promise<void> {
    if (d.valor) d.valor = parseFloat(d.valor);
    await updateDoc(doc(db, 'despesas', id), d);
  },

  // --- INVESTIMENTOS ---
  async addInvestimento(data: any): Promise<void> {
    const uid = auth.currentUser?.uid;
    await addDoc(collection(db, 'investimentos'), {
      ...data,
      userId: uid,
      valorUnitario: parseFloat(data.valorUnitario) || 0,
      quantidade: parseFloat(data.quantidade) || 0,
      valorTotal: parseFloat(data.valorTotal) || 0,
      createdAt: serverTimestamp(),
    });
  },

  listenInvestimentos(
    cb: (d: any[]) => void,
    uid?: string | string[]
  ): Unsubscribe {
    const currentUid = auth.currentUser?.uid;
    const targetUid = uid || currentUid;
    const q = query(
      collection(db, 'investimentos'),
      where('userId', Array.isArray(targetUid) ? 'in' : '==', targetUid),
      orderBy('data', 'desc')
    );
    return onSnapshot(q, (s) =>
      cb(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  },

  async deleteInvestimento(id: string): Promise<void> {
    await deleteDoc(doc(db, 'investimentos', id));
  },

  async updateInvestimento(id: string, d: any): Promise<void> {
    if (d.valorUnitario) d.valorUnitario = parseFloat(d.valorUnitario);
    if (d.quantidade) d.quantidade = parseFloat(d.quantidade);
    if (d.valorTotal) d.valorTotal = parseFloat(d.valorTotal);
    await updateDoc(doc(db, 'investimentos', id), d);
  },

  // --- EVENTOS ---
  async addEventoInvestimento(data: any): Promise<void> {
    const uid = auth.currentUser?.uid;
    await addDoc(collection(db, 'eventos_investimento'), {
      ...data,
      userId: uid,
      valor: parseFloat(data.valor) || 0,
      impostoRetido: parseFloat(data.impostoRetido) || 0,
      quantidade: parseFloat(data.quantidade) || 0,
      createdAt: serverTimestamp(),
    });
  },

  listenEventosInvestimento(
    cb: (d: any[]) => void,
    uid?: string | string[]
  ): Unsubscribe {
    const currentUid = auth.currentUser?.uid;
    const targetUid = uid || currentUid;
    const q = query(
      collection(db, 'eventos_investimento'),
      where('userId', Array.isArray(targetUid) ? 'in' : '==', targetUid),
      orderBy('data', 'desc')
    );
    return onSnapshot(q, (s) =>
      cb(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  },

  async deleteEventoInvestimento(id: string): Promise<void> {
    await deleteDoc(doc(db, 'eventos_investimento', id));
  },

  // --- CACHE DE PREÇOS ---
  async getPrecosCache(
    tickers: string[]
  ): Promise<{ [key: string]: CotacaoCache }> {
    const results: { [key: string]: CotacaoCache } = {};
    if (tickers.length === 0) return results;
    const promises = tickers.map((t) => getDoc(doc(db, 'cotacoes_cache', t)));
    const snapshots = await Promise.all(promises);
    snapshots.forEach((s) => {
      if (s.exists()) results[s.id] = s.data() as CotacaoCache;
    });
    return results;
  },

  async updatePrecoCache(ticker: string, preco: number): Promise<void> {
    await setDoc(
      doc(db, 'cotacoes_cache', ticker),
      { preco, updatedAt: Date.now() },
      { merge: true }
    );
  },
};

(window as any).firestoreAPI = firestoreAPI;
export default firestoreAPI;
