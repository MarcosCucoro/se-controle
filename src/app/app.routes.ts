import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login';
import { RegisterComponent } from './components/register/register';
import { DashboardComponent } from './components/dashboard/dashboard';
import { ExtractComponent } from './components/extract/extract';
import { ForgotPasswordComponent } from './components/forgot-password/forgot-password';
import { GraficoComponent } from './components/grafico/grafico';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'dashboard', component: DashboardComponent },
  { path: 'extract', component: ExtractComponent },
  { path: 'grafic', component: GraficoComponent },
  { path: '**', redirectTo: '/login' }
];
