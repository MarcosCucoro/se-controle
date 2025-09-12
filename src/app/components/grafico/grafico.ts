import { CommonModule } from '@angular/common';
import { Component, computed, effect, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TransactionService } from '../../services/transaction.service';
import { Chart, ChartConfiguration } from 'chart.js/auto';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';

type Tx = { categoria: string; valor: number | string; data: any; tipo?: 'receita' | 'despesa' };

@Component({
  selector: 'app-grafico',
  imports: [CommonModule, RouterModule, MatCardModule, MatIconModule, MatButtonModule],
  templateUrl: './grafico.html',
  styleUrl: './grafico.css',
})
export class GraficoComponent {
  private tx = inject(TransactionService);

  @ViewChild('chartDespesas') chartDespesasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartReceitas') chartReceitasRef!: ElementRef<HTMLCanvasElement>;

  private chartDespesas?: Chart;
  private chartReceitas?: Chart;

  activeDate = signal(new Date());
  transactions = signal<Tx[]>([]);

  constructor() {
    // alimenta as transações
    this.tx.transactions$.subscribe((list) => this.transactions.set(list as Tx[]));

    // redesenha ao mudar mês ou dados
    effect(() => {
      const _ = this.monthFiltered(); // só para reagir
      queueMicrotask(() => this.renderCharts()); // garante @ViewChild pronto
    });
  }

  ngOnInit() {
    // já existe tua subscription de transactions no constructor
    // Adiciona um observer para mudanças de classe no <body> (dark/light)
    const obs = new MutationObserver(() => this.renderCharts());
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // Se quiser, também observa prefers-color-scheme:
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', () => this.renderCharts());
  }

  // --- filtro por mês ---
  monthFiltered = computed(() => {
    const all = this.transactions();
    const ref = this.activeDate();
    const y = ref.getFullYear();
    const m = ref.getMonth();
    return all.filter((t) => {
      const d = this.asDate(t.data);
      return d.getFullYear() === y && d.getMonth() === m;
    });
  });

  receitasByCat = computed(() => this.groupByCategory(this.monthFiltered(), 'receita'));
  despesasByCat = computed(() => this.groupByCategory(this.monthFiltered(), 'despesa'));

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
    return this.activeDate()
      .toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      .replace(/^\w/, (c) => c.toUpperCase());
  }

  // --- charts ---
  private renderCharts() {
    const despesas = this.despesasByCat();
    const receitas = this.receitasByCat();

    const legendColor = this.cssVar('--color-text') || '#111';

    // Paletas: despesas puxam do --color-error, receitas do --color-success
    const palDesp = this.makePalette(despesas.length, '--color-error');
    const palRece = this.makePalette(receitas.length, '--color-success');

    const cfgDesp = this.buildDoughnutCfg(
      despesas.map(d => d.categoria),
      despesas.map(d => d.total),
      palDesp,
      legendColor
    );

    const cfgRece = this.buildDoughnutCfg(
      receitas.map(d => d.categoria),
      receitas.map(d => d.total),
      palRece,
      legendColor
    );

    // destruir e recriar (evita overlay)
    this.chartDespesas?.destroy();
    this.chartReceitas?.destroy();

    if (this.chartDespesasRef) {
      this.chartDespesas = new Chart(this.chartDespesasRef.nativeElement, cfgDesp);
    }
    if (this.chartReceitasRef) {
      this.chartReceitas = new Chart(this.chartReceitasRef.nativeElement, cfgRece);
    }
  }

  // --- helpers ---
  private asDate(v: any): Date {
    return v && typeof v.toDate === 'function' ? v.toDate() : new Date(v);
  }
  private toNumber(v: number | string): number {
    if (typeof v === 'number') return v;
    const n = Number(
      String(v)
        .replace(/\s|R\$/g, '')
        .replace(/\./g, '')
        .replace(',', '.')
    );
    return isNaN(n) ? 0 : n;
  }
  private typeOf(t: Tx): 'receita' | 'despesa' {
    if (t.tipo) return t.tipo;
    const c = (t.categoria || '').toLowerCase();
    const receitas = [
      'salário',
      'salario',
      'freelance',
      'investimentos',
      'vendas',
      'outros',
      'outros_receita',
    ];
    return receitas.includes(c) ? 'receita' : 'despesa';
  }
  private groupByCategory(list: Tx[], kind: 'receita' | 'despesa') {
    const map = new Map<string, number>();
    list
      .filter((t) => this.typeOf(t) === kind)
      .forEach((t) => {
        const key = t.categoria || 'Sem categoria';
        map.set(key, (map.get(key) || 0) + this.toNumber(t.valor));
      });
    // ordem decrescente
    return Array.from(map.entries())
      .map(([categoria, total]) => ({ categoria, total }))
      .sort((a, b) => b.total - a.total);
  }

  /** Lê variáveis do CSS (theme.css) */
  private cssVar(name: string) {
    return getComputedStyle(document.documentElement)
      .getPropertyValue(name).trim() || undefined;
  }

  /** Gera uma paleta legível, usando o tema atual (light/dark). */
  private makePalette(n: number, accentVar: string) {
    // cor de base vinda do tema (ex.: --color-error ou --color-success)
    const base = this.cssVar(accentVar) || '#2196F3';

    // se houver poucas categorias, use tons do base;
    // se houver muitas, gere HSL girando o matiz.
    const colors: string[] = [];
    for (let i = 0; i < n; i++) {
      // mistura: para i=0 usa base, depois cria variações em HSL
      if (i === 0) {
        colors.push(base);
      } else {
        const hue = Math.round((360 / n) * i);
        // tons com boa leitura em ambos os temas
        colors.push(`hsl(${hue} 65% ${this.cssVar('--color-bg') ? '55%' : '45%'})`);
      }
    }
    return colors;
  }

  private buildDoughnutCfg(labels: string[], values: number[], colors: string[], legendColor: string): ChartConfiguration<'doughnut'> {
    return {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderWidth: 0,
            hoverOffset: 6
          }
        ]
      },
      options: {
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: legendColor }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed as number;
                return `${ctx.label}: ${v.toLocaleString('pt-BR', {
                  style: 'currency',
                  currency: 'BRL'
                })}`;
              }
            }
          }
        },
        cutout: '60%' // rosquinha
      }
    };
  }

  /** Converte “marcadores” de makePalette para arrays RGBA coerentes com Chart */
  private resolvePalette(markers: string[]): { fills: string[]; borders: string[] } {
    const parseRGB = (c: string) => {
      // aceita #rrggbb, rgb(a), etc.
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.fillStyle = c;
      // ctx.fillStyle vira “rgb(r, g, b)”
      const rgb = ctx.fillStyle.match(/\d+/g)?.map(Number) || [33, 150, 243];
      const [r, g, b] = rgb;
      return { r, g, b };
    };
    const fills: string[] = [];
    const borders: string[] = [];

    for (const m of markers) {
      const { base, alpha, borderAlpha } = JSON.parse(m);
      const { r, g, b } = parseRGB(base);
      fills.push(`rgba(${r}, ${g}, ${b}, ${alpha})`);
      borders.push(`rgba(${r}, ${g}, ${b}, ${borderAlpha})`);
    }
    return { fills, borders };
  }

  /** Cores de texto/grade herdadas do tema */
  private chartTextColor(): string {
    return this.cssVar('--color-text') || '#e6eaf2';
  }
  private chartGridColor(): string {
    return this.cssVar('--color-border') || 'rgba(0,0,0,.15)';
  }


}

