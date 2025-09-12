import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterModule } from '@angular/router';
import { Observable } from 'rxjs';

import { DashboardData } from '../../model/transaction.models';
import { AuthService } from '../../services/auth';
import { TransactionService } from '../../services/transaction.service';
import { AddTransactionModalComponent } from '../add-transaction-modal/add-transaction-modal';

type Tx = {
  id: string;
  data: any;            // Date | string | Timestamp
  descricao: string;
  categoria: string;
  valor: number | string;
  tipo?: 'receita' | 'despesa';
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, MatButtonModule, MatIconModule, MatMenuModule, MatCardModule, AddTransactionModalComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit {
  readonly dialog = inject(MatDialog);
  hide = false;
  activeDate = signal(new Date());
  transactionsSignal = signal<Tx[]>([]);

  dashboardData: DashboardData | null = null;
  userName: string | null = null;
  selectedMonth = new Date().toLocaleString('pt-BR', { month: 'long' }).toUpperCase();
  months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  // Controle do modal
  isModalVisible = false;
  data$: Observable<DashboardData>;

  constructor(
    private authService: AuthService,
    private router: Router,
    private tx: TransactionService
  ) {
    this.data$ = this.tx.dashboardData$;
    this.tx.transactions$.subscribe(list => this.transactionsSignal.set(list as Tx[]));
  }

  // Helpers
  private asDate(v: any): Date {
    // Firestore Timestamp → toDate()
    if (v && typeof v === 'object' && typeof v.toDate === 'function') return v.toDate();
    return new Date(v);
  }
  private toNumber(v: number | string): number {
    if (typeof v === 'number') return v;
    const n = Number(String(v).replace(/\s|R\$/g, '').replace(/\./g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }
  private typeOf(t: Tx): 'receita' | 'despesa' {
    if (t.tipo) return t.tipo;
    const c = (t.categoria || '').toLowerCase();
    const receitas = ['salário', 'salario', 'freelance', 'investimentos', 'vendas', 'outros', 'outros_receita'];
    return receitas.includes(c) ? 'receita' : 'despesa';
  }

  // Filtra pelo mês ativo
  monthFiltered = computed(() => {
    const ref = this.activeDate();
    const y = ref.getFullYear();
    const m = ref.getMonth();
    return this.transactionsSignal().filter(t => {
      const d = this.asDate(t.data);
      return d.getFullYear() === y && d.getMonth() === m;
    });
  });

  // Totais do mês
  totalReceitas = computed(() =>
    this.monthFiltered()
      .filter(t => this.typeOf(t) === 'receita')
      .reduce((s, t) => s + this.toNumber(t.valor), 0)
  );
  totalDespesas = computed(() =>
    this.monthFiltered()
      .filter(t => this.typeOf(t) === 'despesa')
      .reduce((s, t) => s + this.toNumber(t.valor), 0)
  );
  saldo = computed(() => this.totalReceitas() - this.totalDespesas());

  prevMonth() {
    const d = new Date(this.activeDate()); d.setMonth(d.getMonth() - 1); this.activeDate.set(d);
  }
  nextMonth() {
    const d = new Date(this.activeDate()); d.setMonth(d.getMonth() + 1); this.activeDate.set(d);
  }
  monthLabel(): string {
    return this.activeDate().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      .replace(/^\w/, c => c.toUpperCase());
  }

  ngOnInit(): void {
    this.loadUserProfile();
  }

  selectMonth(m: string) { this.selectedMonth = m; }

  async loadUserProfile() {
    try {
      const idTokenObservable = await this.authService.getIdToken();
      if (idTokenObservable) {
        this.userName = idTokenObservable;
      } else {
        console.warn('ID token is null.');
      }
    } catch (error) {
      console.error('Erro ao carregar perfil do usuário:', error);
    }
  }

  async logout() {
    try {
      await this.authService.logout();
      this.router.navigate(['/login']);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      alert('Erro ao fazer logout.');
    }
  }

  goToTransactions() {
    this.router.navigate(['/transactions']);
  }

  // Métodos do modal
  openAddTransactionModal(): void {
    this.isModalVisible = true;
  }

  closeAddTransactionModal(): void {
    this.isModalVisible = false;
  }

}

