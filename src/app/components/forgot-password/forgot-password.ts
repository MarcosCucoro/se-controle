import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { ToastrService } from 'ngx-toastr';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-forgot-password',
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPasswordComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private toast = inject(ToastrService);

  // estado da URL
  oobCode: string | null = null; // presente quando o usuário clicou no link do e-mail
  mode: string | null = null; // deve vir "resetPassword"
  emailFromCode: string | null = null;

  // forms
  emailForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  hide = true;
  resetForm = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirm: ['', [Validators.required]],
  });

  constructor() {
    // lê query params (quando vem do e-mail)
    this.route.queryParamMap.subscribe(async (params) => {
      this.oobCode = params.get('oobCode');
      this.mode = params.get('mode');

      if (this.mode === 'resetPassword' && this.oobCode) {
        // valida código e obtém email (se inválido, mostra erro)
        try {
          this.emailFromCode = await this.auth.verifyResetCode(this.oobCode);
        } catch (e: any) {
          this.toast.error('Link inválido ou expirado. Solicite novamente.');
          // volta ao modo "solicitar e-mail"
          this.oobCode = null;
          this.mode = null;
        }
      }
    });
  }

  // === Fluxo 1: solicitar link ===
  async sendResetEmail() {
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    const email = this.emailForm.value.email!;
    try {
      await this.auth.requestPasswordReset(email);
      this.toast.success('Enviamos um e-mail com instruções para redefinir sua senha.');
      // opcional: navegar para login
      this.router.navigate(['/login']);
    } catch (e: any) {
      this.toast.error(e?.message || 'Não foi possível enviar o e-mail.');
    }
  }

  // === Fluxo 2: criar nova senha (com oobCode) ===
  async confirmNewPassword() {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    const { password, confirm } = this.resetForm.value;
    if (password !== confirm) {
      this.toast.warning('As senhas não coincidem.');
      return;
    }
    if (!this.oobCode) {
      this.toast.error('Código ausente. Abra pelo link do e-mail.');
      return;
    }
    try {
      await this.auth.confirmResetPassword(this.oobCode, password!);
      this.toast.success('Senha redefinida com sucesso! Faça login.');
      this.router.navigate(['/login']);
    } catch (e: any) {
      this.toast.error(e?.message || 'Falha ao redefinir a senha.');
    }
  }

  // helpers de erro
  getEmailError() {
    const c = this.emailForm.get('email');
    if (c?.hasError('required')) return 'Informe seu e-mail';
    if (c?.hasError('email')) return 'E-mail inválido';
    return '';
  }
}
