"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pagarFaturaCartao = exports.gerenciarExclusaoCascata = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const firestore_1 = require("firebase-admin/firestore");
const date_1 = require("./date");
// Função auxiliar para inicializar admin (caso ainda não inicializado)
if (!admin.apps.length) {
    admin.initializeApp();
}
const MAX_BATCH_OPERATIONS = 450;
async function assertUserHasFamilyAccess(authUid, ownerUserId) {
    if (!ownerUserId) {
        throw new https_1.HttpsError('invalid-argument', 'ownerUserId é obrigatório.');
    }
    if (authUid === ownerUserId) {
        return;
    }
    const ownerDoc = await (0, firestore_1.getFirestore)('financeiro-db').collection('users').doc(ownerUserId).get();
    const connectedMembers = ownerDoc.data()?.connectedMembers || [];
    if (!Array.isArray(connectedMembers) || !connectedMembers.includes(authUid)) {
        throw new https_1.HttpsError('permission-denied', 'Usuário sem permissão para gerenciar esses dados.');
    }
}
async function commitDeleteChunks(docs) {
    const db = (0, firestore_1.getFirestore)('financeiro-db');
    for (let start = 0; start < docs.length; start += MAX_BATCH_OPERATIONS) {
        const batch = db.batch();
        const chunk = docs.slice(start, start + MAX_BATCH_OPERATIONS);
        chunk.forEach((snapshot) => {
            batch.delete(snapshot.ref);
        });
        await batch.commit();
    }
}
/**
 * FUNÇÃO 3: Gerencia a exclusão em cascata de despesas parceladas de forma transacional.
 * Recebe a despesa-base e exclui a parcela atual e as futuras do mesmo compraId.
 */
exports.gerenciarExclusaoCascata = (0, https_1.onCall)(async (request) => {
    const { data, auth } = request;
    if (!auth) {
        throw new https_1.HttpsError('unauthenticated', 'O usuário precisa estar logado.');
    }
    const compraId = typeof data?.compraId === 'string' ? data.compraId : '';
    const ownerUserId = typeof data?.ownerUserId === 'string' ? data.ownerUserId : '';
    const parcelaAtual = Number(data?.parcelaAtual || 1);
    if (!compraId) {
        throw new https_1.HttpsError('invalid-argument', 'O compraId é obrigatório.');
    }
    try {
        const db = (0, firestore_1.getFirestore)('financeiro-db');
        await assertUserHasFamilyAccess(auth.uid, ownerUserId);
        const despesasQuery = db
            .collection('despesas')
            .where('userId', '==', ownerUserId)
            .where('compraId', '==', compraId);
        const snapshot = await despesasQuery.get();
        if (snapshot.empty) {
            return { status: 'success', message: 'Nenhuma despesa encontrada para este grupo.', count: 0 };
        }
        const docsToDelete = snapshot.docs.filter((snapshotDoc) => {
            const docParcelaAtual = Number(snapshotDoc.data().parcelaAtual || 1);
            return docParcelaAtual >= parcelaAtual;
        });
        if (docsToDelete.length === 0) {
            return { status: 'success', message: 'Nenhuma parcela futura encontrada.', count: 0 };
        }
        await commitDeleteChunks(docsToDelete);
        return { status: 'success', count: docsToDelete.length };
    }
    catch (error) {
        console.error('Erro na exclusao em cascata:', error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError('internal', 'Falha ao executar exclusão em lote.');
    }
});
/**
 * FUNÇÃO 4: Lógica de Pagamento de Fatura Transacional
 * Calcula pendências e gera dívida no mês posterior caso pagamento seja parcial.
 */
exports.pagarFaturaCartao = (0, https_1.onCall)(async (request) => {
    const { data, auth } = request;
    if (!auth) {
        throw new https_1.HttpsError('unauthenticated', 'Requer autenticação.');
    }
    const cartaoId = typeof data?.cartaoId === 'string' ? data.cartaoId : '';
    const nomeCartao = typeof data?.nomeCartao === 'string' ? data.nomeCartao : '';
    const mesReferencia = typeof data?.mesReferencia === 'string' ? data.mesReferencia : '';
    const startDate = typeof data?.startDate === 'string' ? data.startDate : '';
    const endDate = typeof data?.endDate === 'string' ? data.endDate : '';
    const ownerUserId = typeof data?.ownerUserId === 'string' && data.ownerUserId
        ? data.ownerUserId
        : auth.uid;
    const valorPago = Number(data?.valorPago || 0);
    const valorTotalFatura = Number(data?.valorTotalFatura || 0);
    if (!cartaoId || !nomeCartao || !mesReferencia || !startDate || !endDate) {
        throw new https_1.HttpsError('invalid-argument', 'Dados da fatura incompletos.');
    }
    if (!Number.isFinite(valorPago) || !Number.isFinite(valorTotalFatura)) {
        throw new https_1.HttpsError('invalid-argument', 'Valores da fatura inválidos.');
    }
    try {
        const db = (0, firestore_1.getFirestore)('financeiro-db');
        await assertUserHasFamilyAccess(auth.uid, ownerUserId);
        const despesasRef = db.collection('despesas');
        const q = despesasRef
            .where('userId', '==', ownerUserId)
            .where('cartaoId', '==', cartaoId)
            .where('pago', '==', false)
            .where('data', '>=', startDate)
            .where('data', '<=', endDate);
        const result = await db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(q);
            if (snapshot.empty) {
                return { processedCount: 0, generatedCarryover: false };
            }
            if (snapshot.size > MAX_BATCH_OPERATIONS - 1) {
                throw new https_1.HttpsError('failed-precondition', 'A fatura possui lançamentos demais para processamento atômico em uma única transação.');
            }
            snapshot.docs.forEach((docSnapshot) => {
                transaction.update(docSnapshot.ref, {
                    pago: true,
                    status: 'pago',
                    dataPagamentoFatura: admin.firestore.FieldValue.serverTimestamp(),
                });
            });
            const hasPartialPayment = valorPago < valorTotalFatura;
            if (hasPartialPayment) {
                const diferenca = valorTotalFatura - valorPago;
                const [ano, mes] = mesReferencia.split('-').map(Number);
                const newDocRef = despesasRef.doc();
                transaction.set(newDocRef, {
                    userId: ownerUserId,
                    descricao: `Restante Fatura ${nomeCartao} (${mes}/${ano})`,
                    categoriaId: 'dividas',
                    categoria: 'dividas',
                    formaPagamento: 'cartao_credito',
                    cartaoId,
                    nomeCartao,
                    valor: parseFloat(diferenca.toFixed(2)),
                    data: (0, date_1.getCarryoverInvoiceDate)(mesReferencia),
                    status: 'pendente',
                    pago: false,
                    parcelaAtual: 1,
                    totalParcelas: 1,
                    observacao: 'Gerado via Cloud Function (pagamento parcial de fatura).',
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                });
            }
            return {
                processedCount: snapshot.size,
                generatedCarryover: hasPartialPayment,
            };
        });
        return {
            status: 'success',
            processedCount: result.processedCount,
            generatedCarryover: result.generatedCarryover,
            message: 'Fatura processada com segurança no backend.',
        };
    }
    catch (error) {
        console.error('Erro ao pagar fatura:', error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError('internal', 'Falha crítica ao pagar a fatura.');
    }
});
//# sourceMappingURL=despesas.js.map