import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

// Inicialização não é necessária aqui se já foi feita no index.ts principal, 
// mas usaremos getFirestore('financeiro-db') diretamente.

interface PendingInviteRecord {
  email: string;
  role: string;
  date?: string;
}

interface InviteRecord {
  fromUid: string;
  fromName: string;
  role: string;
  permissions?: Record<string, boolean>;
  toEmail: string;
}

export const enviarConviteFamilia = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'O usuário deve estar logado.');
  }

  const { email, role, permissoes } = request.data;
  const uid = request.auth.uid;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  
  if (!normalizedEmail || !role) {
    throw new HttpsError('invalid-argument', 'Email e role são obrigatórios.');
  }

  if (normalizedEmail === String(request.auth.token.email || '').trim().toLowerCase()) {
    throw new HttpsError('invalid-argument', 'Auto-convite inválido.');
  }

  const db = getFirestore('financeiro-db');
  
  // Buscar usuário atual para pegar o nome
  const userDoc = await db.collection('users').doc(uid).get();
  const userName = userDoc.data()?.name || 'Alguém';

  const safePermissoes = permissoes || {
    receitas: true,
    despesas: true,
    investimentos: true,
  };

  const usersSnapshot = await db.collection('users').where('email', '==', normalizedEmail).get();

  if (usersSnapshot.empty) {
    // Convite para pessoa sem conta
    const qInvite = await db.collection('invites')
      .where('toEmail', '==', normalizedEmail)
      .where('fromUid', '==', uid)
      .get();
      
    if (!qInvite.empty) {
      throw new HttpsError('already-exists', 'Convite já enviado.');
    }

    await db.collection('invites').add({
      toEmail: normalizedEmail,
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
        email: normalizedEmail,
        role,
        date: new Date().toISOString(),
      }),
    });
    return { status: 'pending' };
  }

  // Usuário já tem conta, vincula automaticamente
  const usuarioConvidado = usersSnapshot.docs[0];
  const uidConvidado = usuarioConvidado.id;
  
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

export const aceitarConviteFamilia = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'O usuário deve estar logado.');
  }

  const userEmail = request.auth.token.email;
  const userUid = request.auth.uid;
  const db = getFirestore('financeiro-db');
  const inviteId = typeof request.data?.inviteId === 'string' ? request.data.inviteId : '';
  const normalizedEmail = String(userEmail || '').trim().toLowerCase();

  let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];

  if (inviteId) {
    const inviteDoc = await db.collection('invites').doc(inviteId).get();

    if (!inviteDoc.exists) {
      return { accepted: false };
    }

    const inviteData = inviteDoc.data();
    if (!inviteData || inviteData.toEmail !== normalizedEmail) {
      throw new HttpsError('permission-denied', 'Convite não pertence ao usuário autenticado.');
    }

    docs = [inviteDoc as FirebaseFirestore.QueryDocumentSnapshot];
  } else {
    const snapshot = await db.collection('invites').where('toEmail', '==', normalizedEmail).get();

    if (snapshot.empty) {
      return { accepted: false };
    }

    docs = snapshot.docs;
  }

  const batch = db.batch();
  let inviterName = '';
  let inviterUid = '';

  docs.forEach((d) => {
    const invite = d.data() as InviteRecord;
    inviterName = invite.fromName;
    inviterUid = invite.fromUid;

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
    inviterName,
    inviterUid,
  };
});

export const removerMembroFamilia = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'O usuário deve estar logado.');
  }

  const { uidMembro, isPending } = request.data;
  const uid = request.auth.uid;
  const db = getFirestore('financeiro-db');

  if (isPending || uidMembro.includes('@')) {
    const userDoc = await db.collection('users').doc(uid).get();
    const pendentes = (userDoc.data()?.pendingInvites || []) as PendingInviteRecord[];
    const novosPendentes = pendentes.filter((pendingInvite) => pendingInvite.email !== uidMembro);
    
    await db.collection('users').doc(uid).update({
      pendingInvites: novosPendentes,
    });

    const snaps = await db.collection('invites')
      .where('toEmail', '==', String(uidMembro).trim().toLowerCase())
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
