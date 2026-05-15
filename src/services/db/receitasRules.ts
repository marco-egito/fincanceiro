import type { Receita } from './ReceitasRepository';

export type ReceitaPayload = Omit<Receita, 'id'>;

export function buildReceitaPayload(userId: string, receita: Partial<Receita>): ReceitaPayload {
  return {
    ...receita,
    userId,
    descricao: receita.descricao || '',
    valor: Number(receita.valor || 0),
    data: receita.data || '',
    categoriaId: receita.categoriaId || '',
    recebido: Boolean(receita.recebido),
  };
}
