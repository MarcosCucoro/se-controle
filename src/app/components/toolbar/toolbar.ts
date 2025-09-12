import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatDividerModule } from '@angular/material/divider';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth';
import { ThemeService } from '../../services/custom-theme.service';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule
  ],
  templateUrl: './toolbar.html',
  styleUrl: './toolbar.css'
})
export class ToolbarComponent implements OnInit, OnDestroy {
  userName = '';
  isLoggedIn = false;
  private authSubscription?: Subscription;
  private theme = inject(ThemeService);
  themeIsDark = false;

  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Observa mudanças no estado de autenticação
    this.authSubscription = this.authService.currentUser$.subscribe(user => {
      this.isLoggedIn = !!user;
      if (user) {
        // Obtém o nome do usuário do email (parte antes do @)
        // Ou você pode usar user.displayName se estiver configurado
        this.userName = user.displayName || user.email?.split('@')[0] || 'Usuário';
      } else {
        this.userName = '';
      }
    });
  }

  ngOnDestroy(): void {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
  }

  onToggleTheme() {
    this.theme.toggle();
  }

  iconTheme() {
    const m = this.theme.current;
    return m === 'dark' ? 'light_mode' : m === 'light' ? 'dark_mode' : 'contrast';
  }
  labelTheme() {
    const m = this.theme.current;
    return m === 'dark' ? 'Tema claro' : m === 'light' ? 'Tema escuro' : 'Seguindo o sistema';
  }

  async logout(): Promise<void> {
    try {
      await this.authService.logout();
      this.router.navigate(['/login']);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
    }
  }
}

