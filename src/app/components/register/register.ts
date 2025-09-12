import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  FormGroupDirective,
  NgForm,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterModule } from '@angular/router';
import { ToastrService } from 'ngx-toastr';

import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './register.html',
  styleUrl: './register.css',
})

export class RegisterComponent {
  // Helpers
  hide1 = true; hide2 = true;
  registerForm: FormGroup;

  passwordsMatch: ValidatorFn = (group: AbstractControl) => {
    const passCtrl = group.get('password');
    const confCtrl = group.get('confirmPassword');
    if (!passCtrl || !confCtrl) return null;

    const p = passCtrl.value ?? '';
    const c = confCtrl.value ?? '';

    const match = p && c && p === c;

    if (!match) {
      const errs = { ...(confCtrl.errors || {}), passwordsMismatch: true };
      confCtrl.setErrors(errs);
      return { passwordsMismatch: true };
    } else {
      // limpa somente esse erro, mantendo outros
      if (confCtrl.hasError('passwordsMismatch')) {
        const { passwordsMismatch, ...rest } = confCtrl.errors || {};
        confCtrl.setErrors(Object.keys(rest).length ? rest : null);
      }
      return null;
    }
  };

  constructor(private fb: FormBuilder, private router: Router, private toastr: ToastrService, private authService: AuthService) {
    this.registerForm = this.fb.group({
      name: new FormControl('', Validators.required),
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required, Validators.minLength(6)]),
      confirmPassword: new FormControl('', Validators.required),
    }, { validators: this.passwordsMatch });
  }

  async onSubmit() {
    if (this.registerForm.invalid) return;

    const { name, email, password, confirmPassword } = this.registerForm.value;

    if (password !== confirmPassword) {
      this.toastr.warning('As senhas não coincidem.', 'Atenção');
      return;
    }

    try {
      // If register returns a Promise, use await directly:
      await this.authService.register(email!, password!);

      this.toastr.success('Usuário registrado com sucesso! Faça login para continuar.', 'Sucesso');
      this.router.navigate(['/login']);
    } catch (err) {
      const msg = this.extractErrorMessage(err);
      this.toastr.error(msg, 'Erro ao registrar');
    }
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      return err.error?.error || err.error?.message || err.message || 'Erro inesperado no servidor.';
    }
    return 'Erro inesperado.';
  }
}
