import { Injectable } from '@angular/core';
import {
  Firestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  limitToLast,
  onSnapshot,
  Timestamp,
  QueryConstraint,
  DocumentSnapshot,
  CollectionReference,
  Query,
  serverTimestamp,
} from '@angular/fire/firestore';
import { Observable, BehaviorSubject, combineLatest, map, switchMap, of, take, firstValueFrom } from 'rxjs';
import {
  Transaction,
  CreateTransactionDTO,
  UpdateTransactionDTO,
  TransactionFilters,
  DashboardData,
  PaginatedResult,
  PaginationOptions,
  CategorySummary,
  MonthlyEvolution,
  PeriodStats,
  TransactionUtils,
  DEFAULT_CATEGORIES,
} from '../model/transaction.models';
import { Auth, user } from '@angular/fire/auth';

@Injectable({
  providedIn: 'root',
})
export class TransactionService {
  private currentUserId$ = new BehaviorSubject<string | null>(null);
  private transactionsSubject$ = new BehaviorSubject<Transaction[]>([]);

  public transactions$ = this.transactionsSubject$.asObservable();

  constructor(private firestore: Firestore, private auth: Auth) {
    user(this.auth).subscribe(u => {
      const uid = u?.uid ?? null;
      this.currentUserId$.next(uid);

      if (uid) this.startTransactionsListener(uid);
      else {
        this.transactionsSubject$.next([]);
      }
    });
  }

  public dashboardData$ = this.transactions$.pipe(
    map((transactions) => {
      const totalReceitas = transactions
        .filter(t => t.tipo === 'receita')
        .reduce((sum, t) => sum + Number(t.valor || 0), 0);

      const totalDespesas = transactions
        .filter(t => t.tipo === 'despesa')
        .reduce((sum, t) => sum + Number(t.valor || 0), 0);

      return {
        totalReceitas,
        totalDespesas,
        saldoTotal: totalReceitas - totalDespesas
      } as DashboardData;
    })
  );

  private async getUserIdOrThrow(): Promise<string> {
    const direct = this.auth.currentUser?.uid;
    if (direct) return direct;
    const u = await firstValueFrom(user(this.auth).pipe(take(1)));
    if (u?.uid) return u.uid;
    throw new Error('Usuário não autenticado');
  }

  getCurrentUserId(): string | null {
    console.log('Current User ID:', this.currentUserId$.value);
    return this.currentUserId$.value;
  }

  private startTransactionsListener(userId: string): void {
    const transactionsRef = collection(this.firestore, `users/${userId}/transactions`);
    const q = query(transactionsRef, orderBy('data', 'desc'));

    onSnapshot(q, (snapshot) => {
      const transactions: Transaction[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        transactions.push({
          id: doc.id,
          ...data,
          data: data['data'] instanceof Timestamp ? data['data'].toDate() : data['data'],
          createdAt:
            data['createdAt'] instanceof Timestamp ? data['createdAt'].toDate() : data['createdAt'],
          updatedAt:
            data['updatedAt'] instanceof Timestamp ? data['updatedAt'].toDate() : data['updatedAt'],
        } as Transaction);
      });
      this.transactionsSubject$.next(transactions);
    });
  }

  private parseBRLToNumber(input: string | number): number {
    if (typeof input === 'number') return input;
    const cleaned = input
      .replace(/\s|R\$/g, '')
      .replace(/\./g, '')
      .replace(',', '.');
    const n = Number(cleaned);
    return isNaN(n) ? 0 : n;
  }

  private toTimestamp(d: any): Timestamp {
    if (d instanceof Timestamp) return d;
    if (d instanceof Date) return Timestamp.fromDate(d);
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d));
    if (m) return Timestamp.fromDate(new Date(+m[3], +m[2] - 1, +m[1]));
    return Timestamp.fromDate(new Date(d));
  }

  async createTransaction(dto: CreateTransactionDTO): Promise<string> {
    const userId = await this.getUserIdOrThrow();
    const tx = {
      ...dto,
      valor: this.parseBRLToNumber(dto.valor as any),
      data: this.toTimestamp(dto.data as any),
      userId,
      status: dto.status ?? 'concluida',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = collection(this.firestore, `users/${userId}/transactions`);
    const docRef = await addDoc(ref, tx);
    return docRef.id;
  }


  async updateTransaction(transactionId: string, updates: UpdateTransactionDTO): Promise<void> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      throw new Error('Usuário não autenticado');
    }

    try {
      const transactionRef = doc(this.firestore, `users/${userId}/transactions/${transactionId}`);
      await updateDoc(transactionRef, {
        ...updates,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error('Erro ao atualizar transação:', error);
      throw new Error('Falha ao atualizar transação');
    }
  }

  async deleteTransaction(transactionId: string): Promise<void> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      throw new Error('Usuário não autenticado');
    }

    try {
      const transactionRef = doc(this.firestore, `users/${userId}/transactions/${transactionId}`);
      await deleteDoc(transactionRef);
    } catch (error) {
      console.error('Erro ao excluir transação:', error);
      throw new Error('Falha ao excluir transação');
    }
  }

  async getTransaction(transactionId: string): Promise<Transaction | null> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      throw new Error('Usuário não autenticado');
    }

    try {
      const transactionRef = doc(this.firestore, `users/${userId}/transactions/${transactionId}`);
      const docSnap = await getDoc(transactionRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ...data,
          data: data['data'] instanceof Timestamp ? data['data'].toDate() : data['data'],
          createdAt:
            data['createdAt'] instanceof Timestamp ? data['createdAt'].toDate() : data['createdAt'],
          updatedAt:
            data['updatedAt'] instanceof Timestamp ? data['updatedAt'].toDate() : data['updatedAt'],
        } as Transaction;
      }

      return null;
    } catch (error) {
      console.error('Erro ao buscar transação:', error);
      throw new Error('Falha ao buscar transação');
    }
  }

  async getTransactions(
    filters?: TransactionFilters,
    pagination?: PaginationOptions
  ): Promise<PaginatedResult<Transaction>> {
    const userId = this.getCurrentUserId();
    if (!userId) {
      throw new Error('Usuário não autenticado');
    }

    try {
      const transactionsRef = collection(this.firestore, `users/${userId}/transactions`);
      const constraints: QueryConstraint[] = [];

      // Aplicar filtros
      if (filters?.tipo) {
        constraints.push(where('tipo', '==', filters.tipo));
      }
      if (filters?.categoria) {
        constraints.push(where('categoria', '==', filters.categoria));
      }
      if (filters?.status) {
        constraints.push(where('status', '==', filters.status));
      }
      if (filters?.dataInicio) {
        constraints.push(where('data', '>=', filters.dataInicio));
      }
      if (filters?.dataFim) {
        constraints.push(where('data', '<=', filters.dataFim));
      }

      // Ordenação
      const orderField = pagination?.orderBy || 'data';
      const orderDirection = pagination?.orderDirection || 'desc';
      constraints.push(orderBy(orderField, orderDirection));

      // Paginação
      const pageLimit = pagination?.limit || 20;
      constraints.push(limit(pageLimit));

      const q = query(transactionsRef, ...constraints);
      const querySnapshot = await getDocs(q);

      const transactions: Transaction[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        transactions.push({
          id: doc.id,
          ...data,
          data: data['data'] instanceof Timestamp ? data['data'].toDate() : data['data'],
          createdAt:
            data['createdAt'] instanceof Timestamp ? data['createdAt'].toDate() : data['createdAt'],
          updatedAt:
            data['updatedAt'] instanceof Timestamp ? data['updatedAt'].toDate() : data['updatedAt'],
        } as Transaction);
      });

      // Aplicar filtros adicionais que não podem ser feitos no Firestore
      let filteredTransactions = transactions;
      if (filters) {
        filteredTransactions = TransactionUtils.filterTransactions(transactions, filters);
      }

      const page = pagination?.page || 1;
      const total = filteredTransactions.length;
      const hasNext = total === pageLimit;
      const hasPrevious = page > 1;

      return {
        data: filteredTransactions,
        total,
        page,
        limit: pageLimit,
        hasNext,
        hasPrevious,
      };
    } catch (error) {
      console.error('Erro ao buscar transações:', error);
      throw new Error('Falha ao buscar transações');
    }
  }

  /**
   * Obtém transações em tempo real com filtros
   */
  getTransactionsRealTime(filters?: TransactionFilters): Observable<Transaction[]> {
    return this.transactions$.pipe(
      map((transactions) => {
        if (!filters) return transactions;
        return TransactionUtils.filterTransactions(transactions, filters);
      })
    );
  }

  /**
   * Calcula dados do dashboard
   */
  private calculateDashboardData(transactions: Transaction[]): DashboardData {
    const receitas = transactions.filter((t) => t.tipo === 'receita');
    const despesas = transactions.filter((t) => t.tipo === 'despesa');

    const totalReceitas = receitas.reduce((sum, t) => sum + t.valor, 0);
    const totalDespesas = despesas.reduce((sum, t) => sum + t.valor, 0);
    const saldoTotal = totalReceitas - totalDespesas;

    // Transações recentes (últimas 5)
    const transacoesRecentes = transactions.slice(0, 5);

    // Resumo por categoria
    const receitasPorCategoria = TransactionUtils.groupByCategory(receitas);
    const despesasPorCategoria = TransactionUtils.groupByCategory(despesas);

    // Evolução mensal (últimos 6 meses)
    const evolucaoMensal = this.calculateMonthlyEvolution(transactions);

    return {
      saldoTotal,
      totalReceitas,
      totalDespesas,
      // transacoesRecentes,
      // receitasPorCategoria,
      // despesasPorCategoria,
      // evolucaoMensal,
    };
  }

  /**
   * Calcula evolução mensal
   */
  private calculateMonthlyEvolution(transactions: Transaction[]): MonthlyEvolution[] {
    const monthlyData: Record<string, MonthlyEvolution> = {};
    const now = new Date();

    // Inicializa últimos 6 meses
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const monthNames = [
        'Janeiro',
        'Fevereiro',
        'Março',
        'Abril',
        'Maio',
        'Junho',
        'Julho',
        'Agosto',
        'Setembro',
        'Outubro',
        'Novembro',
        'Dezembro',
      ];

      monthlyData[key] = {
        mes: monthNames[date.getMonth()],
        ano: date.getFullYear(),
        receitas: 0,
        despesas: 0,
        saldo: 0,
      };
    }

    // Agrupa transações por mês
    transactions.forEach((transaction) => {
      const date = TransactionUtils.timestampToDate(transaction.data);
      const key = `${date.getFullYear()}-${date.getMonth()}`;

      if (monthlyData[key]) {
        if (transaction.tipo === 'receita') {
          monthlyData[key].receitas += transaction.valor;
        } else {
          monthlyData[key].despesas += transaction.valor;
        }
      }
    });

    // Calcula saldo de cada mês
    Object.values(monthlyData).forEach((month) => {
      month.saldo = month.receitas - month.despesas;
    });

    return Object.values(monthlyData);
  }

  /**
   * Obtém estatísticas de um período
   */
  async getPeriodStats(dataInicio: Date, dataFim: Date): Promise<PeriodStats> {
    const filters: TransactionFilters = { dataInicio, dataFim };
    const result = await this.getTransactions(filters);
    const transactions = result.data;

    const receitas = transactions.filter((t) => t.tipo === 'receita');
    const despesas = transactions.filter((t) => t.tipo === 'despesa');

    const totalReceitas = receitas.reduce((sum, t) => sum + t.valor, 0);
    const totalDespesas = despesas.reduce((sum, t) => sum + t.valor, 0);

    // Categoria top
    const receitasPorCategoria = TransactionUtils.groupByCategory(receitas);
    const despesasPorCategoria = TransactionUtils.groupByCategory(despesas);

    const categoriaTopReceita =
      receitasPorCategoria.length > 0 ? receitasPorCategoria[0].categoria : undefined;
    const categoriaTopDespesa =
      despesasPorCategoria.length > 0 ? despesasPorCategoria[0].categoria : undefined;

    return {
      periodo: `${TransactionUtils.formatDate(dataInicio)} - ${TransactionUtils.formatDate(
        dataFim
      )}`,
      receitas: totalReceitas,
      despesas: totalDespesas,
      saldo: totalReceitas - totalDespesas,
      transacoes: transactions.length,
      categoriaTopReceita,
      categoriaTopDespesa,
    };
  }

  /**
   * Obtém categorias disponíveis
   */
  getCategories() {
    return DEFAULT_CATEGORIES;
  }

  /**
   * Obtém categorias por tipo
   */
  getCategoriesByType(tipo: 'receita' | 'despesa') {
    return DEFAULT_CATEGORIES.filter((cat) => cat.type === tipo);
  }

  /**
   * Limpa dados locais (útil para logout)
   */
  clearData(): void {
    this.currentUserId$.next(null);
    this.transactionsSubject$.next([]);
  }

  /**
   * Exporta transações para CSV
   */
  exportToCSV(transactions: Transaction[]): string {
    const headers = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Status'];
    const rows = transactions.map((t) => [
      TransactionUtils.formatDate(t.data),
      t.tipo,
      t.categoria,
      t.descricao,
      t.valor.toString(),
      t.status,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((field) => `"${field}"`).join(','))
      .join('\n');

    return csvContent;
  }

  /**
   * Importa transações de CSV
   */
  async importFromCSV(csvContent: string): Promise<number> {
    const lines = csvContent.split('\n');
    const headers = lines[0].split(',').map((h) => h.replace(/"/g, ''));
    let imported = 0;

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map((v) => v.replace(/"/g, ''));

      if (values.length >= 5) {
        try {
          const transaction: CreateTransactionDTO = {
            data: new Date(values[0]),
            tipo: values[1] as 'receita' | 'despesa',
            categoria: values[2],
            descricao: values[3],
            valor: parseFloat(values[4]),
            status: (values[5] as any) || 'concluida',
          };

          await this.createTransaction(transaction);
          imported++;
        } catch (error) {
          console.warn(`Erro ao importar linha ${i + 1}:`, error);
        }
      }
    }

    return imported;
  }
}
