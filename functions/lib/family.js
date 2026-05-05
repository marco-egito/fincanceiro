"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.removerMembroFamilia = exports.aceitarConviteFamilia = exports.enviarConviteFamilia = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
// Inicialização não é necessária aqui se já foi feita no index.ts principal, 
// mas usaremos admin.firestore() diretamente.
exports.enviarConviteFamilia = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'O usuário deve estar logado.');
    }
    const { email, role, permissoes } = request.data;
    const uid = request.auth.uid;
    if (!email || !role) {
        throw new https_1.HttpsError('invalid-argument', 'Email e role são obrigatórios.');
    }
    const db = admin.firestore();
    // Buscar usuário atual para pegar o nome
    const userDoc = await db.collection('users').doc(uid).get();
    const userName = userDoc.data()?.name || 'Alguém';
    const safePermissoes = permissoes || {
        receitas: true,
        despesas: true,
        investimentos: true,
    };
    const usersSnapshot = await db.collection('users').where('email', '==', email).get();
    if (usersSnapshot.empty) {
        // Convite para pessoa sem conta
        const qInvite = await db.collection('invites')
            .where('toEmail', '==', email)
            .where('fromUid', '==', uid)
            .get();
        if (!qInvite.empty) {
            throw new https_1.HttpsError('already-exists', 'Convite já enviado.');
        }
        await db.collection('invites').add({
            toEmail: email,
            fromUid: uid,
            fromName: userName,
            role: role,
            permissions: safePermissoes,
            status: 'pending',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            emailSent: false,
        });
        await db.collection('users').doc(uid).update({
            pendingInvites: admin.firestore.FieldValue.arrayUnion({
                email,
                role,
                date: new Date().toISOString(),
            }),
        });
        return { status: 'pending' };
    }
    // Usuário já tem conta, vincula automaticamente
    const usuarioConvidado = usersSnapshot.docs[0];
    const uidConvidado = usuarioConvidado.id;
    if (uidConvidado === uid) {
        throw new https_1.HttpsError('invalid-argument', 'Auto-convite inválido.');
    }
    const batch = db.batch();
    // Atualiza quem convidou
    batch.update(db.collection('users').doc(uid), {
        connectedMembers: admin.firestore.FieldValue.arrayUnion(uidConvidado),
        [`familyRoles.${uidConvidado}`]: role,
        [`familyPermissions.${uidConvidado}`]: safePermissoes,
    });
    // Atualiza o convidado
    batch.update(db.collection('users').doc(uidConvidado), {
        connectedMembers: admin.firestore.FieldValue.arrayUnion(uid),
        [`familyRoles.${uid}`]: 'Familiar',
    });
    await batch.commit();
    return { status: 'linked' };
});
exports.aceitarConviteFamilia = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'O usuário deve estar logado.');
    }
    const userEmail = request.auth.token.email;
    const userUid = request.auth.uid;
    const db = admin.firestore();
    const snapshot = await db.collection('invites').where('toEmail', '==', userEmail).get();
    if (snapshot.empty) {
        return { accepted: false };
    }
    const batch = db.batch();
    let lastInviteData = {};
    snapshot.docs.forEach((d) => {
        const invite = d.data();
        lastInviteData = invite;
        const invitePerms = invite.permissions || {
            receitas: true,
            despesas: true,
            investimentos: true,
        };
        const ownerRef = db.collection('users').doc(invite.fromUid);
        batch.update(ownerRef, {
            connectedMembers: admin.firestore.FieldValue.arrayUnion(userUid),
            [`familyRoles.${userUid}`]: invite.role,
            [`familyPermissions.${userUid}`]: invitePerms,
        });
        const newUserRef = db.collection('users').doc(userUid);
        batch.update(newUserRef, {
            connectedMembers: admin.firestore.FieldValue.arrayUnion(invite.fromUid),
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
});
exports.removerMembroFamilia = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'O usuário deve estar logado.');
    }
    const { uidMembro, isPending } = request.data;
    const uid = request.auth.uid;
    const db = admin.firestore();
    if (isPending || uidMembro.includes('@')) {
        const userDoc = await db.collection('users').doc(uid).get();
        const pendentes = userDoc.data()?.pendingInvites || [];
        const novosPendentes = pendentes.filter((p) => p.email !== uidMembro);
        await db.collection('users').doc(uid).update({
            pendingInvites: novosPendentes,
        });
        const snaps = await db.collection('invites')
            .where('toEmail', '==', uidMembro)
            .where('fromUid', '==', uid)
            .get();
        const batch = db.batch();
        snaps.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        return { success: true };
    }
    const batch = db.batch();
    batch.update(db.collection('users').doc(uid), {
        connectedMembers: admin.firestore.FieldValue.arrayRemove(uidMembro),
        [`familyRoles.${uidMembro}`]: admin.firestore.FieldValue.delete(),
        [`familyPermissions.${uidMembro}`]: admin.firestore.FieldValue.delete(),
    });
    batch.update(db.collection('users').doc(uidMembro), {
        connectedMembers: admin.firestore.FieldValue.arrayRemove(uid),
        [`familyRoles.${uid}`]: admin.firestore.FieldValue.delete(),
        [`familyPermissions.${uid}`]: admin.firestore.FieldValue.delete(),
    });
    await batch.commit();
    return { success: true };
});
//# sourceMappingURL=family.js.map