"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pagarFaturaCartao = exports.gerenciarExclusaoCascata = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
// Função auxiliar para inicializar admin (caso ainda não inicializado)
if (!admin.apps.length) {
    admin.initializeApp();
}
/**
 * FUNÇÃO 3: Gerencia a exclusão em cascata de despesas parceladas de forma transacional.
 * Recebe o compraId e exclui todos os documentos na coleção 'despesas' que compartilham este compraId.
 */
exports.gerenciarExclusaoCascata = (0, https_1.onCall)(async (request) => {
    const { data, auth } = request;
    if (!auth) {
        throw new https_1.HttpsError('unauthenticated', 'O usuário precisa estar logado.');
    }
    const { compraId, workspaceId } = data;
    if (!compraId) {
        throw new https_1.HttpsError('invalid-argument', 'O compraId é obrigatório.');
    }
    try {
        const db = admin.firestore();
        // Suportando ambas as modelagens (legada e nova com subcoleções)
        let despesasQuery;
        if (workspaceId) {
            despesasQuery = db
                .collection('workspaces')
                .doc(workspaceId)
                .collection('despesas')
                .where('compraId', '==', compraId);
        }
        else {
            despesasQuery = db
                .collection('despesas')
                .where('compraId', '==', compraId);
        }
        const snapshot = await despesasQuery.get();
        if (snapshot.empty) {
            return { status: 'success', message: 'Nenhuma despesa encontrada para este grupo.', count: 0 };
        }
        const batch = db.batch();
        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        await batch.commit();
        return { status: 'success', count: snapshot.size };
    }
    catch (error) {
        console.error('Erro na exclusao em cascata:', error);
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
    const { cartaoId, nomeCartao, mesReferencia, valorPago, valorTotalFatura, startDate, endDate, workspaceId } = data;
    try {
        const db = admin.firestore();
        let despesasRef;
        if (workspaceId) {
            despesasRef = db.collection('workspaces').doc(workspaceId).collection('despesas');
        }
        else {
            despesasRef = db.collection('despesas');
        }
        const q = despesasRef
            .where('cartaoId', '==', cartaoId)
            .where('pago', '==', false)
            .where('data', '>=', startDate)
            .where('data', '<=', endDate);
        const snapshot = await q.get();
        const batch = db.batch();
        // 1. Marca todas como pagas
        snapshot.docs.forEach((doc) => {
            batch.update(doc.ref, {
                pago: true,
                status: 'pago',
                dataPagamentoFatura: admin.firestore.FieldValue.serverTimestamp(),
            });
        });
        // 2. Cria a despesa complementar se foi pagamento parcial
        if (valorPago < valorTotalFatura) {
            const diferenca = valorTotalFatura - valorPago;
            const [ano, mes] = mesReferencia.split('-').map(Number);
            const dataProximoMes = new Date(ano, mes, 10); // Ex: vcto dia 10
            const newDocRef = despesasRef.doc();
            batch.set(newDocRef, {
                userId: auth.uid,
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
                observacao: 'Gerado via Cloud Function (Pagamento Menor da Fatura).',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
        await batch.commit();
        return { status: 'success', messsage: 'Fatura processada perfeitamente na nuvem.' };
    }
    catch (error) {
        console.error('Erro ao pagar fatura:', error);
        throw new https_1.HttpsError('internal', 'Falha crítica ao pagar a fatura.');
    }
});
//# sourceMappingURL=despesas.js.map