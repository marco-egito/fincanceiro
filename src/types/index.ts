import type { FieldValue, Timestamp } from 'firebase/firestore';

/**
 * index.ts - Definições de Tipos Globais da Aplicação
 * Versão atualizada: Padronização para 'ticker' e adição de 'status' em Receita.
 */

// Tipo para datas e timestamps do Firebase
export type FirestoreTimestamp = Timestamp | FieldValue | null | undefined;

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  name?: string;
  profession?: string;
  phone?: string;
  city?: string;
  state?: string;
  photoURL?: string;
  connectedMembers?: string[];
  familyRoles?: { [uid: string]: string };
  updatedAt?: FirestoreTimestamp;
}

export interface Cartao {
  id?: string;
  userId: string;
  nome: string;
  diaFechamento: number;
  diaVencimento: number;
  limite: number;
  cor: string;
  familiarNome?: string;
  usado: number; // Adicionado para suporte à UI de configurações
  createdAt?: FirestoreTimestamp;
}

export interface Receita {
  id?: string;
  userId: string;
  descricao: string;
  valor: number;
  data: string; // Formato YYYY-MM-DD
  categoria: string;
  status?: 'pendente' | 'recebido' | string; // Adicionado para corrigir erro de build
  createdAt?: FirestoreTimestamp;
  recorrente?: boolean;
  ultimaGeracao?: string;
  recorrenciaParentId?: string;
}

export interface Despesa {
  id?: string;
  userId: string;
  descricao: string;
  categoria: string;
  pessoa: string;
  formaPagamento: 'vista' | 'prazo' | 'cartao' | 'cartao_credito' | string;
  cartaoId?: string | null;
  nomeCartao?: string | null;
  valor: number;
  data: string;
  status: 'pendente' | 'pago';
  pago: boolean;
  parcelaAtual: number;
  totalParcelas: number;
  compraId?: string | null;
  createdAt?: FirestoreTimestamp;
  recorrente?: boolean;
  ultimaGeracao?: string;
  recorrenciaParentId?: string;
}

export interface Investimento {
  id?: string;
  userId: string;
  ticker: string; // Padronizado para ticker conforme banco de dados
  tipo: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  data: string;
  corretora?: string;
  createdAt?: FirestoreTimestamp;
}

export interface EventoInvestimento {
  id?: string;
  userId: string;
  ticker: string; // Padronizado para ticker conforme banco de dados
  tipo:
    | 'dividendos'
    | 'jcp'
    | 'rendimento'
    | 'restituicao'
    | 'bonificacao'
    | 'aluguel_btc'
    | 'venda'
    | 'resgate'
    | string;
  valor: number;
  impostoRetido?: number;
  quantidade?: number;
  categoriaAtivo?: string;
  data: string;
  createdAt?: FirestoreTimestamp;
}

export interface CotacaoCache {
  preco: number;
  updatedAt: number;
}
