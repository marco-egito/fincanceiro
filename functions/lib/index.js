"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificarExclusaoFamilia = exports.enviarEmailConviteApp = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const v2_1 = require("firebase-functions/v2");
const params_1 = require("firebase-functions/params");
const admin = require("firebase-admin");
const firestore_2 = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");
// Inicializa o Admin SDK
admin.initializeApp();
// Define a região padrão para todos os gatilhos da 2ª Geração (São Paulo)
(0, v2_1.setGlobalOptions)({ region: 'southamerica-east1' });
const inviteEmailUser = (0, params_1.defineSecret)('INVITE_EMAIL_USER');
const inviteEmailPass = (0, params_1.defineSecret)('INVITE_EMAIL_PASS');
const inviteEmailFrom = (0, params_1.defineString)('INVITE_EMAIL_FROM', {
    default: '"Controle Financeiro" <no-reply@financeiro.local>',
});
const inviteAcceptUrl = (0, params_1.defineString)('INVITE_ACCEPT_URL', {
    default: 'http://localhost:5173',
});
function getTransporter() {
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: inviteEmailUser.value(),
            pass: inviteEmailPass.value(),
        },
    });
}
/**
 * FUNÇÃO 1: Envia e-mail quando um convite de família é criado
 */
exports.enviarEmailConviteApp = (0, firestore_1.onDocumentCreated)({
    database: 'financeiro-db',
    document: 'invites/{inviteId}',
    secrets: [inviteEmailUser, inviteEmailPass],
}, async (event) => {
    const snap = event.data;
    if (!snap)
        return;
    const convite = snap.data();
    const inviteId = event.params.inviteId;
    const transporter = getTransporter();
    console.log(`📧 Enviando convite para: ${convite.toEmail}`);
    const baseUrl = inviteAcceptUrl.value().replace(/\/+$/, '');
    const linkAceite = `${baseUrl}/?invite=${inviteId}`;
    const htmlEmail = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
            <div style="background-color: #2563EB; padding: 20px; text-align: center;">
                <h1 style="color: white; margin: 0;">💰 Controle Financeiro</h1>
            </div>
            <div style="padding: 20px; background-color: #ffffff;">
                <h2 style="color: #333;">Olá!</h2>
                <p style="font-size: 16px; color: #555;">
                    <strong>${convite.fromName}</strong> convidou você para fazer parte do núcleo familiar.
                </p>
                <div style="text-align: center; margin-top: 30px;">
                    <a href="${linkAceite}" style="background-color: #10B981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
                        Aceitar Convite
                    </a>
                </div>
            </div>
        </div>
    `;
    const mailOptions = {
        from: inviteEmailFrom.value(),
        to: convite.toEmail,
        subject: `Convite de Família: ${convite.fromName} convidou você!`,
        html: htmlEmail,
    };
    try {
        await transporter.sendMail(mailOptions);
        await snap.ref.update({
            emailSent: true,
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        console.log('✅ E-mail de convite enviado!');
    }
    catch (error) {
        console.error('❌ Erro convite:', error);
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido ao enviar convite.';
        await snap.ref.update({ emailError: errorMessage });
    }
});
/**
 * FUNÇÃO 2: Notifica a família quando um usuário exclui sua conta
 * Gatilho: Quando o documento na coleção 'users' é removido
 */
exports.notificarExclusaoFamilia = (0, firestore_1.onDocumentDeleted)({
    database: 'financeiro-db',
    document: 'users/{userId}',
    secrets: [inviteEmailUser, inviteEmailPass],
}, async (event) => {
    const snap = event.data;
    if (!snap)
        return;
    const userData = snap.data();
    const familyMembers = userData.connectedMembers || [];
    const userName = userData.name || 'Um membro da família';
    // Se ele for o único membro, não há quem notificar
    if (familyMembers.length <= 1) {
        console.log('Usuário não possuía outros membros vinculados.');
        return;
    }
    try {
        const transporter = getTransporter();
        // 1. Buscar os documentos de todos os membros restantes para pegar os e-mails
        const memberIds = familyMembers.filter((uid) => uid !== event.params.userId);
        const membersPromises = memberIds.map((uid) => (0, firestore_2.getFirestore)('financeiro-db').collection('users').doc(uid).get());
        const memberSnaps = await Promise.all(membersPromises);
        const emails = memberSnaps
            .map((s) => s.data()?.email)
            .filter((email) => !!email); // Remove valores nulos ou indefinidos
        if (emails.length === 0) {
            console.log('Nenhum e-mail de familiar encontrado.');
            return;
        }
        // 2. Montar o e-mail de aviso
        const mailOptions = {
            from: inviteEmailFrom.value(),
            to: emails.join(', '), // Envia para todos os familiares
            subject: 'Aviso: Alteração no Núcleo Familiar',
            html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #ef4444;">Notificação de Exclusão de Conta</h2>
            <p>Olá,</p>
            <p>Informamos que <strong>${userName}</strong> excluiu permanentemente a sua conta e todos os dados vinculados.</p>
            <p>Como resultado, este membro não faz mais parte do seu núcleo familiar no <strong>Controle Financeiro</strong>.</p>
            <br>
            <p style="font-size: 12px; color: #999;">Esta é uma mensagem automática de segurança.</p>
          </div>
        `,
        };
        await transporter.sendMail(mailOptions);
        console.log(`✅ Notificação de exclusão enviada para ${emails.length} familiares.`);
    }
    catch (error) {
        console.error('❌ Erro ao notificar família sobre exclusão:', error);
    }
});
// --- NOVAS EXPORTAÇÕES (Fase 3: Módulo Financeiro Backend) ---
__exportStar(require("./despesas"), exports);
__exportStar(require("./family"), exports);
__exportStar(require("./dashboard"), exports);
//# sourceMappingURL=index.js.map