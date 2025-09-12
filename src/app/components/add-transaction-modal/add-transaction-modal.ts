import { Component, EventEmitter, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { TransactionService } from '../../services/transaction.service';

export interface Transaction {
  id?: string;
  tipo: 'receita' | 'despesa';
  valor: number;
  data: Date;
  categoria: string;
  descricao: string;
  userId?: string;
}

export interface Categoria {
  value: string;
  label: string;
}

@Component({
  selector: 'app-add-transaction-modal',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
  ],
  templateUrl: './add-transaction-modal.html',
  styleUrl: './add-transaction-modal.css'
})
export class AddTransactionModalComponent implements OnInit {
  @Input() isVisible = false;
  @Output() closeModal = new EventEmitter<void>();
  @Output() transactionSaved = new EventEmitter<Transaction>();

  transactionForm!: FormGroup;
  transactionType: 'receita' | 'despesa' = 'receita';

  // Categorias predefinidas
  categorias: Categoria[] = [
    // Receitas
    { value: 'salario', label: 'Salário' },
    { value: 'freelance', label: 'Freelance' },
    { value: 'investimentos', label: 'Investimentos' },
    { value: 'vendas', label: 'Vendas' },
    { value: 'outros_receita', label: 'Outros' },

    // Despesas
    { value: 'alimentacao', label: 'Alimentação' },
    { value: 'transporte', label: 'Transporte' },
    { value: 'moradia', label: 'Moradia' },
    { value: 'saude', label: 'Saúde' },
    { value: 'educacao', label: 'Educação' },
    { value: 'lazer', label: 'Lazer' },
    { value: 'compras', label: 'Compras' },
    { value: 'contas', label: 'Contas' },
    { value: 'outros_despesa', label: 'Outros' }
  ];

  constructor(private formBuilder: FormBuilder, private transactionService: TransactionService) { }

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    this.transactionForm = this.formBuilder.group({
      valor: ['', [Validators.required, Validators.min(0.01)]],
      data: [new Date(), Validators.required],
      categoria: ['', Validators.required],
      descricao: ['', [Validators.required, Validators.minLength(3)]]
    });
  }

  onMoneyInput(e: Event) {
    const input = e.target as HTMLInputElement;
    // pega só dígitos
    const digits = input.value.replace(/\D/g, '');
    // transforma em centavos
    const cents = digits ? parseInt(digits, 10) : 0;
    const value = (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    input.value = value;
    this.transactionForm.get('valor')!.setValue(value, { emitEvent: false });
  }

  // (opcional) na submissão, converta para número:
  getValorNumber(): number {
    const s = this.transactionForm.get('valor')!.value ?? '';
    const n = Number(s.replace(/\s|R\$|\./g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }

  toggleTransactionType(): void {
    this.transactionType = this.transactionType === 'receita' ? 'despesa' : 'receita';

    // Limpar categoria quando mudar o tipo, pois as categorias podem ser diferentes
    this.transactionForm.patchValue({ categoria: '' });
  }

  getCategoriasFiltradas(): Categoria[] {
    if (this.transactionType === 'receita') {
      return this.categorias.filter(cat =>
        ['salario', 'freelance', 'investimentos', 'vendas', 'outros_receita'].includes(cat.value)
      );
    } else {
      return this.categorias.filter(cat =>
        ['alimentacao', 'transporte', 'moradia', 'saude', 'educacao', 'lazer', 'compras', 'contas', 'outros_despesa'].includes(cat.value)
      );
    }
  }

  onSubmit(): void {
    if (this.transactionForm.invalid) {
      this.transactionForm.markAllAsTouched();
      return;
    }

    const raw = this.transactionForm.value;
    const dto = {
      ...raw,
      tipo: this.transactionType,
    };
    this.transactionService.createTransaction(dto as any)
      .then((id) => {
        this.transactionSaved.emit({ id, ...raw });
        this.resetForm();
        this.closeModal.emit();
      })
      .catch((err) => {
        console.error('Salvar transação - erro:', err);
        const msg =
          err?.code === 'permission-denied' ? 'Permissão negada nas regras do Firestore.' :
            err?.message || 'Erro ao salvar transação. Tente novamente.';
        alert(msg);
      });
  }

  close(): void {
    this.resetForm();
    this.closeModal.emit();
  }

  onOverlayClick(event: MouseEvent): void {
    // Fechar modal apenas se clicar no overlay, não no conteúdo
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  private resetForm(): void {
    this.transactionForm.reset();
    this.transactionType = 'receita';
    this.transactionForm.patchValue({
      data: new Date()
    });
  }

  // Getters para facilitar acesso aos controles do formulário
  get valor() { return this.transactionForm.get('valor'); }
  get data() { return this.transactionForm.get('data'); }
  get categoria() { return this.transactionForm.get('categoria'); }
  get descricao() { return this.transactionForm.get('descricao'); }
}

