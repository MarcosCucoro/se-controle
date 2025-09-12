import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterModule, Router } from '@angular/router';

import { TransactionService } from '../../services/transaction.service'; // ajuste o path
import { AddTransactionModalComponent } from '../add-transaction-modal/add-transaction-modal';
// Tipagem mínima para exibir
type Tx = {
  id: string;
  data: any;            // Date | string | Timestamp
  descricao: string;
  categoria: string;
  valor: number | string;
  tipo?: 'receita' | 'despesa';
};

@Component({
  selector: 'app-extract',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    AddTransactionModalComponent,
    MatIconModule,
    MatButtonModule,
    MatCardModule,
    MatTableModule,
    MatDividerModule,
    MatTooltipModule
  ],
  templateUrl: './extract.html',
  styleUrl: './extract.css'
})

export class ExtractComponent {
  private tx = inject(TransactionService);
  private router = inject(Router);
  hide = false;
  // mês selecionado (hoje)
  activeDate = signal(new Date());

  // stream original
  transactionsSignal = signal<Tx[]>([]);
  // datasource da tabela (Material)
  dataSource = new MatTableDataSource<Tx>([]);
  displayedColumns = ['data', 'descricao', 'categoria', 'valor', 'acoes'];
  isModalVisible = false;


  // filtros por mês
  monthFiltered = computed(() => {
    const all = this.transactionsSignal();
    const ref = this.activeDate();
    const y = ref.getFullYear();
    const m = ref.getMonth();
    return all.filter(t => {
      const d = this.asDate(t.data);
      return d.getFullYear() === y && d.getMonth() === m;
    }).sort((a, b) => +this.asDate(b.data) - +this.asDate(a.data));
  });

  // totais (receitas / despesas / saldo)
  totalReceitas = computed(() =>
    this.monthFiltered().filter(t => this.typeOf(t) === 'receita')
      .reduce((s, t) => s + this.toNumber(t.valor), 0)
  );
  totalDespesas = computed(() =>
    this.monthFiltered().filter(t => this.typeOf(t) === 'despesa')
      .reduce((s, t) => s + this.toNumber(t.valor), 0)
  );
  saldo = computed(() => this.totalReceitas() - this.totalDespesas());

  constructor() {
    // assina o service e atualiza signal/datasource
    this.tx.transactions$.subscribe(list => {
      this.transactionsSignal.set(list as Tx[]);
    });

    effect(() => {
      this.dataSource.data = this.monthFiltered();
    });
  }

  prevMonth() {
    const d = new Date(this.activeDate());
    d.setMonth(d.getMonth() - 1);
    this.activeDate.set(d);
  }
  nextMonth() {
    const d = new Date(this.activeDate());
    d.setMonth(d.getMonth() + 1);
    this.activeDate.set(d);
  }
  monthLabel(): string {
    return this.activeDate().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      .replace(/^\w/, c => c.toUpperCase());
  }

  formatValue(t: Tx): number {
    const v = this.toNumber(t.valor);
    return this.typeOf(t) === 'despesa' ? -v : v;
  }

  private asDate(v: any): Date {
    if (v && typeof v === 'object' && typeof v.toDate === 'function') return v.toDate();
    return new Date(v);
  }
  public toNumber(v: number | string): number {
    if (typeof v === 'number') return v;
    const n = Number(v.replace(/\s|R\$/g, '').replace(/\./g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }
  public typeOf(t: Tx): 'receita' | 'despesa' {
    if (t.tipo) return t.tipo;
    const c = (t.categoria || '').toLowerCase();
    const receitas = ['salário', 'salario', 'freelance', 'investimentos', 'vendas', 'outros'];
    return receitas.includes(c) ? 'receita' : 'despesa';
  }

  openAddTransactionModal(): void {
    this.isModalVisible = true;
  }

  closeAddTransactionModal(): void {
    this.isModalVisible = false;
  }

  editar(tx: Tx) { /* abrir dialog de edição */ }
  excluir(tx: Tx) { /* confirmar e chamar service.deleteTransaction(tx.id) */ }
}

