// ===== INTERFACES E MODELOS DE DADOS =====

import { Timestamp } from '@angular/fire/firestore';

/**
 * Tipos de transação
 */
export type TransactionType = 'receita' | 'despesa';

/**
 * Status da transação
 */
export type TransactionStatus = 'pendente' | 'concluida' | 'cancelada';

/**
 * Categorias de transações
 */
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
}

/**
 * Interface principal da transação
 */
export interface Transaction {
  id?: string;
  userId: string;
  tipo: TransactionType;
  valor: number;
  descricao: string;
  categoria: string;
  data: Date | Timestamp;
  status: TransactionStatus;
  tags?: string[];
  observacoes?: string;
  createdAt: Date | Timestamp;
  updatedAt: Date | Timestamp;
}

/**
 * DTO para criação de transação
 */
export interface CreateTransactionDTO {
  tipo: TransactionType;
  valor: number;
  descricao: string;
  categoria: string;
  data: Date;
  status?: TransactionStatus;
  tags?: string[];
  observacoes?: string;
}

/**
 * DTO para atualização de transação
 */
export interface UpdateTransactionDTO {
  tipo?: TransactionType;
  valor?: number;
  descricao?: string;
  categoria?: string;
  data?: Date;
  status?: TransactionStatus;
  tags?: string[];
  observacoes?: string;
}

/**
 * Filtros para busca de transações
 */
export interface TransactionFilters {
  tipo?: TransactionType;
  categoria?: string;
  status?: TransactionStatus;
  dataInicio?: Date;
  dataFim?: Date;
  valorMinimo?: number;
  valorMaximo?: number;
  tags?: string[];
  busca?: string;
}

/**
 * Dados do dashboard
 */
export interface DashboardData {
  saldoTotal: number;
  totalReceitas: number;
  totalDespesas: number;
  // transacoesRecentes: Transaction[];
  // receitasPorCategoria: CategorySummary[];
  // despesasPorCategoria: CategorySummary[];
  // evolucaoMensal: MonthlyEvolution[];
}

/**
 * Resumo por categoria
 */
export interface CategorySummary {
  categoria: string;
  total: number;
  quantidade: number;
  percentual: number;
}

/**
 * Evolução mensal
 */
export interface MonthlyEvolution {
  mes: string;
  ano: number;
  receitas: number;
  despesas: number;
  saldo: number;
}

/**
 * Resultado paginado
 */
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/**
 * Opções de paginação
 */
export interface PaginationOptions {
  page: number;
  limit: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
}

/**
 * Estatísticas de período
 */
export interface PeriodStats {
  periodo: string;
  receitas: number;
  despesas: number;
  saldo: number;
  transacoes: number;
  categoriaTopReceita?: string;
  categoriaTopDespesa?: string;
}

/**
 * Categorias predefinidas
 */
export const DEFAULT_CATEGORIES: Category[] = [
  // Receitas
  { id: 'salario', name: 'Salário', icon: 'work', color: '#4CAF50', type: 'receita' },
  { id: 'freelance', name: 'Freelance', icon: 'laptop', color: '#2196F3', type: 'receita' },
  { id: 'investimentos', name: 'Investimentos', icon: 'trending_up', color: '#FF9800', type: 'receita' },
  { id: 'vendas', name: 'Vendas', icon: 'store', color: '#9C27B0', type: 'receita' },
  { id: 'bonus', name: 'Bônus', icon: 'card_giftcard', color: '#00BCD4', type: 'receita' },
  { id: 'outros_receita', name: 'Outros', icon: 'more_horiz', color: '#607D8B', type: 'receita' },

  // Despesas
  { id: 'alimentacao', name: 'Alimentação', icon: 'restaurant', color: '#F44336', type: 'despesa' },
  { id: 'transporte', name: 'Transporte', icon: 'directions_car', color: '#E91E63', type: 'despesa' },
  { id: 'moradia', name: 'Moradia', icon: 'home', color: '#9C27B0', type: 'despesa' },
  { id: 'saude', name: 'Saúde', icon: 'local_hospital', color: '#673AB7', type: 'despesa' },
  { id: 'educacao', name: 'Educação', icon: 'school', color: '#3F51B5', type: 'despesa' },
  { id: 'lazer', name: 'Lazer', icon: 'movie', color: '#2196F3', type: 'despesa' },
  { id: 'compras', name: 'Compras', icon: 'shopping_cart', color: '#03A9F4', type: 'despesa' },
  { id: 'contas', name: 'Contas', icon: 'receipt', color: '#00BCD4', type: 'despesa' },
  { id: 'outros_despesa', name: 'Outros', icon: 'more_horiz', color: '#607D8B', type: 'despesa' }
];

/**
 * Utilitários para trabalhar com transações
 */
export class TransactionUtils {

  /**
   * Converte Timestamp do Firestore para Date
   */
  static timestampToDate(timestamp: Timestamp | Date): Date {
    if (timestamp instanceof Date) {
      return timestamp;
    }
    return timestamp.toDate();
  }

  /**
   * Formata valor monetário
   */
  static formatCurrency(value: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  }

  /**
   * Formata data
   */
  static formatDate(date: Date | Timestamp): string {
    const d = this.timestampToDate(date);
    return new Intl.DateTimeFormat('pt-BR').format(d);
  }

  /**
   * Obtém categoria por ID
   */
  static getCategoryById(id: string): Category | undefined {
    return DEFAULT_CATEGORIES.find(cat => cat.id === id);
  }

  /**
   * Obtém categorias por tipo
   */
  static getCategoriesByType(type: TransactionType): Category[] {
    return DEFAULT_CATEGORIES.filter(cat => cat.type === type);
  }

  /**
   * Calcula saldo de uma lista de transações
   */
  static calculateBalance(transactions: Transaction[]): number {
    return transactions.reduce((balance, transaction) => {
      const valor = transaction.valor;
      return transaction.tipo === 'receita'
        ? balance + valor
        : balance - valor;
    }, 0);
  }

  /**
   * Agrupa transações por categoria
   */
  static groupByCategory(transactions: Transaction[]): CategorySummary[] {
    const groups = transactions.reduce((acc, transaction) => {
      const categoria = transaction.categoria;
      if (!acc[categoria]) {
        acc[categoria] = {
          categoria,
          total: 0,
          quantidade: 0,
          percentual: 0
        };
      }
      acc[categoria].total += transaction.valor;
      acc[categoria].quantidade += 1;
      return acc;
    }, {} as Record<string, CategorySummary>);

    const summaries = Object.values(groups);
    const totalGeral = summaries.reduce((sum, item) => sum + item.total, 0);

    // Calcula percentuais
    summaries.forEach(summary => {
      summary.percentual = totalGeral > 0 ? (summary.total / totalGeral) * 100 : 0;
    });

    return summaries.sort((a, b) => b.total - a.total);
  }

  /**
   * Filtra transações
   */
  static filterTransactions(transactions: Transaction[], filters: TransactionFilters): Transaction[] {
    return transactions.filter(transaction => {
      // Filtro por tipo
      if (filters.tipo && transaction.tipo !== filters.tipo) {
        return false;
      }

      // Filtro por categoria
      if (filters.categoria && transaction.categoria !== filters.categoria) {
        return false;
      }

      // Filtro por status
      if (filters.status && transaction.status !== filters.status) {
        return false;
      }

      // Filtro por data
      const transactionDate = this.timestampToDate(transaction.data);
      if (filters.dataInicio && transactionDate < filters.dataInicio) {
        return false;
      }
      if (filters.dataFim && transactionDate > filters.dataFim) {
        return false;
      }

      // Filtro por valor
      if (filters.valorMinimo && transaction.valor < filters.valorMinimo) {
        return false;
      }
      if (filters.valorMaximo && transaction.valor > filters.valorMaximo) {
        return false;
      }

      // Filtro por busca textual
      if (filters.busca) {
        const busca = filters.busca.toLowerCase();
        const descricao = transaction.descricao.toLowerCase();
        const observacoes = transaction.observacoes?.toLowerCase() || '';
        if (!descricao.includes(busca) && !observacoes.includes(busca)) {
          return false;
        }
      }

      return true;
    });
  }
}
