import { addMonthsToIsoDate, todayIsoDate } from '../../utils/date.ts';
import type { Despesa } from './DespesasRepository';

export interface DespesaParcelaPayload extends Omit<Despesa, 'id'> {
  createdAt?: unknown;
}

export function buildDespesaParcelas(
  data: Partial<Despesa> & { parcelasPagas?: number },
  userId: string,
  compraId?: string
): DespesaParcelaPayload[] {
  const valorTotal = Number(data.valor) || 0;
  const totalParcelas = Number(data.totalParcelas) || 1;
  const parcelasPagas = Number(data.parcelasPagas) || 0;
  const valorParcela = valorTotal / totalParcelas;
  const isParcelado = totalParcelas > 1;
  const baseDate = data.data || todayIsoDate();

  return Array.from({ length: totalParcelas }, (_, index) => {
    let status = data.status || 'pendente';
    let pago = data.pago || false;

    if (data.formaPagamento === 'cartao_credito') {
      if (index < parcelasPagas) {
        status = 'pago';
        pago = true;
      } else {
        status = 'pendente';
        pago = false;
      }
    }

    const payload: DespesaParcelaPayload = {
      ...data,
      userId,
      descricao: `${data.descricao}${isParcelado ? ` (${index + 1}/${totalParcelas})` : ''}`,
      valor: parseFloat(valorParcela.toFixed(2)),
      data: addMonthsToIsoDate(baseDate, index),
      status,
      pago,
      parcelaAtual: index + 1,
      totalParcelas,
      categoriaId: data.categoriaId || '',
    } as DespesaParcelaPayload;

    delete (payload as Partial<{ parcelasPagas: number }>).parcelasPagas;

    if (compraId) {
      payload.compraId = compraId;
    }

    return payload;
  });
}

export function shouldDeleteDespesaInCascade(despesa: Pick<Despesa, 'compraId' | 'totalParcelas'>) {
  return Boolean(despesa.compraId && (despesa.totalParcelas || 0) > 1);
}
