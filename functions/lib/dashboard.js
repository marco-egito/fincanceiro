"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.obterResumoDashboard = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const firestore_1 = require("firebase-admin/firestore");
if (!admin.apps.length) {
    admin.initializeApp();
}
function formatDateOnly(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function getDateParts(dateValue) {
    if (typeof dateValue !== 'string') {
        return null;
    }
    const [year, month, day] = dateValue.split('-');
    if (!year || !month || !day) {
        return null;
    }
    return [year, month.padStart(2, '0'), day.padStart(2, '0')];
}
function getFlowKey(dateValue, selectedMonth) {
    const parts = getDateParts(dateValue);
    if (!parts) {
        return null;
    }
    return selectedMonth === null ? parts[1] : parts[2];
}
function buildDashboardRange(year, month) {
    if (month !== 'all') {
        const numericYear = Number(year);
        const monthIndex = Number(month) - 1;
        const currentMonthStart = new Date(numericYear, monthIndex, 1);
        const currentMonthEnd = new Date(numericYear, monthIndex + 1, 0);
        const despesasStart = new Date(numericYear, monthIndex - 1, 1);
        return {
            receitasStart: formatDateOnly(currentMonthStart),
            receitasEnd: formatDateOnly(currentMonthEnd),
            despesasStart: formatDateOnly(despesasStart),
            despesasEnd: formatDateOnly(currentMonthEnd),
            selectedYear: numericYear,
            selectedMonth: monthIndex + 1,
        };
    }
    return {
        receitasStart: `${year}-01-01`,
        receitasEnd: `${year}-12-31`,
        despesasStart: `${year}-01-01`,
        despesasEnd: `${year}-12-31`,
        selectedYear: Number(year),
        selectedMonth: null,
    };
}
async function assertUserHasFamilyAccess(authUid, ownerUserId) {
    if (authUid === ownerUserId) {
        return true;
    }
    const ownerDoc = await (0, firestore_1.getFirestore)('financeiro-db').collection('users').doc(ownerUserId).get();
    const connectedMembers = ownerDoc.data()?.connectedMembers || [];
    return Array.isArray(connectedMembers) && connectedMembers.includes(authUid);
}
async function getAccessibleUserIds(authUid, requestedUserIds) {
    const uniqueUserIds = Array.from(new Set(requestedUserIds.filter((userId) => typeof userId === 'string' && userId.trim().length > 0)));
    if (uniqueUserIds.length === 0) {
        return [authUid];
    }
    const accessChecks = await Promise.all(uniqueUserIds.map(async (userId) => ({
        userId,
        allowed: await assertUserHasFamilyAccess(authUid, userId),
    })));
    const deniedUsers = accessChecks.filter((item) => !item.allowed).map((item) => item.userId);
    if (deniedUsers.length > 0) {
        throw new https_1.HttpsError('permission-denied', 'Voc\u00ea tentou consultar dados de usu\u00e1rios fora do seu n\u00facleo familiar.');
    }
    return uniqueUserIds;
}
function classifyExpenseMonth(despesa, cartoesMap) {
    const dateParts = getDateParts(despesa.data);
    if (!dateParts) {
        return null;
    }
    const [rawYear, rawMonth, rawDay] = dateParts.map(Number);
    if (!rawYear || !rawMonth || !rawDay) {
        return null;
    }
    let effectiveMonth = rawMonth;
    let effectiveYear = rawYear;
    if (despesa.formaPagamento === 'cartao_credito' && despesa.cartaoId && cartoesMap[despesa.cartaoId]) {
        const fechamento = cartoesMap[despesa.cartaoId].fechamento || 31;
        if (rawDay >= fechamento) {
            effectiveMonth += 1;
            if (effectiveMonth > 12) {
                effectiveMonth = 1;
                effectiveYear += 1;
            }
        }
    }
    return { year: effectiveYear, month: effectiveMonth };
}
exports.obterResumoDashboard = (0, https_1.onCall)(async (request) => {
    try {
        const { auth, data } = request;
        if (!auth) {
            throw new https_1.HttpsError('unauthenticated', 'Requer autentica\u00e7\u00e3o.');
        }
        const payload = (data || {});
        const year = typeof payload.year === 'string' && payload.year
            ? payload.year
            : `${new Date().getFullYear()}`;
        const month = typeof payload.month === 'string' && payload.month ? payload.month : 'all';
        const requestedUserIds = Array.isArray(payload.userIds) ? payload.userIds : [auth.uid];
        if (!/^\d{4}$/.test(year)) {
            throw new https_1.HttpsError('invalid-argument', 'Ano inv\u00e1lido para o resumo do dashboard.');
        }
        if (month !== 'all') {
            if (!/^\d{1,2}$/.test(month)) {
                throw new https_1.HttpsError('invalid-argument', 'M\u00eas inv\u00e1lido para o resumo do dashboard.');
            }
            const numericMonth = Number(month);
            if (numericMonth < 1 || numericMonth > 12) {
                throw new https_1.HttpsError('invalid-argument', 'M\u00eas fora do intervalo permitido.');
            }
        }
        const accessibleUserIds = await getAccessibleUserIds(auth.uid, requestedUserIds);
        const accessibleUserIdsSet = new Set(accessibleUserIds);
        const db = (0, firestore_1.getFirestore)('financeiro-db');
        const range = buildDashboardRange(year, month);
        const receitasQuery = db
            .collection('receitas')
            .where('data', '>=', range.receitasStart)
            .where('data', '<=', range.receitasEnd);
        const despesasQuery = db
            .collection('despesas')
            .where('data', '>=', range.despesasStart)
            .where('data', '<=', range.despesasEnd);
        const [receitasSnapshot, despesasSnapshot, cartoesSnapshots, userSnapshots] = await Promise.all([
            receitasQuery.get(),
            despesasQuery.get(),
            Promise.all(accessibleUserIds.map((userId) => db.collection('cartoes').where('userId', '==', userId).get())),
            Promise.all(accessibleUserIds.map((userId) => db.collection('users').doc(userId).get())),
        ]);
        const receitasDocs = receitasSnapshot.docs.filter((docSnapshot) => accessibleUserIdsSet.has(String(docSnapshot.data().userId || '')));
        const despesasDocs = despesasSnapshot.docs.filter((docSnapshot) => accessibleUserIdsSet.has(String(docSnapshot.data().userId || '')));
        const cartoesMap = cartoesSnapshots
            .flatMap((snapshot) => snapshot.docs)
            .reduce((acc, docSnapshot) => {
            acc[docSnapshot.id] = docSnapshot.data();
            return acc;
        }, {});
        const usersMap = userSnapshots.reduce((acc, snapshot) => {
            if (snapshot.exists) {
                const userData = snapshot.data();
                acc[snapshot.id] = String(userData?.name || userData?.nome || 'Familiar');
            }
            return acc;
        }, {});
        let totalReceitas = 0;
        const flowMap = {};
        if (range.selectedMonth === null) {
            for (let monthIndex = 1; monthIndex <= 12; monthIndex += 1) {
                flowMap[String(monthIndex).padStart(2, '0')] = { receitas: 0, despesas: 0, saldo: 0 };
            }
        }
        receitasDocs.forEach((docSnapshot) => {
            const receita = docSnapshot.data();
            const valor = Number(receita.valor) || 0;
            const key = getFlowKey(receita.data, range.selectedMonth);
            totalReceitas += valor;
            if (!key) {
                return;
            }
            if (!flowMap[key]) {
                flowMap[key] = { receitas: 0, despesas: 0, saldo: 0 };
            }
            flowMap[key].receitas += valor;
        });
        let totalDespesas = 0;
        let totalPendentes = 0;
        let despesasCount = 0;
        const categoryTotals = {};
        const familyTotals = {};
        const cardUsageMap = {};
        despesasDocs.forEach((docSnapshot) => {
            const despesa = docSnapshot.data();
            const valor = Number(despesa.valor) || 0;
            const flowKey = getFlowKey(despesa.data, range.selectedMonth);
            if (range.selectedMonth !== null) {
                const classifiedMonth = classifyExpenseMonth(despesa, cartoesMap);
                if (!classifiedMonth) {
                    return;
                }
                if (classifiedMonth.year !== range.selectedYear ||
                    classifiedMonth.month !== range.selectedMonth) {
                    return;
                }
            }
            despesasCount += 1;
            totalDespesas += valor;
            const categoriaKey = despesa.categoriaId || despesa.categoria || 'sem-categoria';
            categoryTotals[categoriaKey] = (categoryTotals[categoriaKey] || 0) + valor;
            const ownerUserId = despesa.userId || '';
            familyTotals[ownerUserId] = (familyTotals[ownerUserId] || 0) + valor;
            if (!despesa.pago && despesa.status !== 'pago') {
                totalPendentes += valor;
            }
            if (flowKey) {
                if (!flowMap[flowKey]) {
                    flowMap[flowKey] = { receitas: 0, despesas: 0, saldo: 0 };
                }
                flowMap[flowKey].despesas += valor;
            }
            if (despesa.formaPagamento === 'cartao_credito' &&
                despesa.cartaoId &&
                (!despesa.pago || despesa.status === 'pendente')) {
                const card = cartoesMap[despesa.cartaoId];
                if (!cardUsageMap[despesa.cartaoId]) {
                    cardUsageMap[despesa.cartaoId] = {
                        cardId: despesa.cartaoId,
                        name: card?.nome || 'Cartão Existente',
                        limite: Number(card?.limite) || 0,
                        valor: 0,
                    };
                }
                cardUsageMap[despesa.cartaoId].valor += valor;
            }
        });
        const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const flowData = Object.keys(flowMap)
            .sort()
            .map((key) => {
            const label = range.selectedMonth === null ? monthNames[Number(key) - 1] || key : key;
            const receitas = Number(flowMap[key].receitas.toFixed(2));
            const despesas = Number(flowMap[key].despesas.toFixed(2));
            return {
                key,
                label,
                receitas,
                despesas,
                saldo: Number((receitas - despesas).toFixed(2)),
            };
        });
        const categoryBreakdown = Object.entries(categoryTotals)
            .map(([key, total]) => ({
            key,
            total: Number(total.toFixed(2)),
        }))
            .sort((a, b) => b.total - a.total);
        const familyBreakdown = Object.entries(familyTotals)
            .map(([userId, total]) => ({
            userId,
            name: usersMap[userId] || 'Familiar',
            total: Number(total.toFixed(2)),
        }))
            .sort((a, b) => b.total - a.total);
        const cardUsage = Object.values(cardUsageMap)
            .map((item) => ({
            ...item,
            valor: Number(item.valor.toFixed(2)),
            porcentagem: item.limite > 0
                ? Math.min(Number(((item.valor / item.limite) * 100).toFixed(2)), 100)
                : 0,
        }))
            .sort((a, b) => b.valor - a.valor);
        const response = {
            totalReceitas: Number(totalReceitas.toFixed(2)),
            totalDespesas: Number(totalDespesas.toFixed(2)),
            totalPendentes: Number(totalPendentes.toFixed(2)),
            balanco: Number((totalReceitas - totalDespesas).toFixed(2)),
            receitasCount: receitasDocs.length,
            despesasCount,
            categoryBreakdown,
            familyBreakdown,
            cardUsage,
            flowData,
            generatedAt: new Date().toISOString(),
        };
        return response;
    }
    catch (error) {
        console.error('Erro ao gerar resumo do dashboard:', {
            authUid: request.auth?.uid || null,
            error,
            payload: request.data || null,
        });
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError('internal', 'Falha ao gerar resumo do dashboard.');
    }
});
//# sourceMappingURL=dashboard.js.map