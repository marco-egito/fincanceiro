"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatDateOnly = formatDateOnly;
exports.getCarryoverInvoiceDate = getCarryoverInvoiceDate;
function formatDateOnly(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
function getCarryoverInvoiceDate(mesReferencia, vencimentoPadrao = 10) {
    const [ano, mes] = mesReferencia.split('-').map(Number);
    if (!ano || !mes) {
        throw new Error(`Mes de referencia invalido: ${mesReferencia}`);
    }
    return formatDateOnly(new Date(ano, mes, vencimentoPadrao));
}
//# sourceMappingURL=date.js.map