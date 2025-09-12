import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'app-theme-mode';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private media = window.matchMedia?.('(prefers-color-scheme: dark)');
  private _mode$ = new BehaviorSubject<ThemeMode>('system');
  mode$ = this._mode$.asObservable();

  /** Chame no boot da app (APP_INITIALIZER ou AppComponent.ngOnInit) */
  init(): void {
    const stored = (localStorage.getItem(STORAGE_KEY) as ThemeMode | null) ?? 'system';
    this.apply(stored);

    // Se estiver em "system", acompanhe mudanças do SO
    this.media?.addEventListener?.('change', () => {
      if (this._mode$.value === 'system') this.apply('system');
    });
  }

  /** Aplica e persiste */
  set(mode: ThemeMode): void {
    localStorage.setItem(STORAGE_KEY, mode);
    this.apply(mode);
  }

  /** Alterna dark <-> light; se estiver em system, alterna para dark */
  toggle(): void {
    const curr = this._mode$.value;
    const next: ThemeMode =
      curr === 'dark' ? 'light' :
      curr === 'light' ? 'dark' : 'dark';
    this.set(next);
  }

  /** Voltar a seguir o sistema */
  followSystem(): void {
    localStorage.setItem(STORAGE_KEY, 'system');
    this.apply('system');
  }

  get current(): ThemeMode { return this._mode$.value; }

  // ------------------

  private apply(mode: ThemeMode): void {
    const root = document.documentElement; // <html>; pode trocar por document.body se preferir

    // Limpa classes usadas pelo seu CSS:
    root.classList.remove('theme-dark', 'theme-force-light');

    if (mode === 'dark') {
      // Força dark via .theme-dark (seu arquivo já lê essa classe)
      root.classList.add('theme-dark');
    } else if (mode === 'light') {
      // Força claro: bloqueia o dark automático do prefers-color-scheme
      root.classList.add('theme-force-light');
    } else {
      // system: não usa classes — deixa o @media (prefers-color-scheme) decidir
      // (garantimos que nenhuma classe de força está aplicada)
    }

    this._mode$.next(mode);
  }
}
