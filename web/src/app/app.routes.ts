import { CanMatchFn, Routes } from '@angular/router';
import { authGuard, visitanteGuard } from './core/auth/auth.guard';
import { contaCarregadaGuard } from './core/espacos/conta-carregada.guard';
import { Shell } from './layout/shell/shell';

const rotasDeAcesso = new Set([
  'entrar',
  'criar-conta',
  'esqueci-a-senha',
  'confirmar-email',
  'redefinir-senha',
]);

const correspondeAoAcesso: CanMatchFn = (_rota, segmentos) =>
  rotasDeAcesso.has(segmentos[0]?.path ?? '');

export const routes: Routes = [
  { path: '', canMatch: [correspondeAoAcesso], loadComponent: () => import('./features/acesso/acesso').then((modulo) => modulo.Acesso), data: { acesso: true }, children: [
    { path: 'entrar', canActivate: [visitanteGuard], title: 'Entrar | DayFlow', data: { tela: 'entrar' }, children: [] },
    { path: 'criar-conta', canActivate: [visitanteGuard], title: 'Criar conta | DayFlow', data: { tela: 'cadastro' }, children: [] },
    { path: 'esqueci-a-senha', canActivate: [visitanteGuard], title: 'Esqueci a senha | DayFlow', data: { tela: 'esqueci' }, children: [] },
    { path: 'confirmar-email', title: 'Confirmar o e-mail | DayFlow', data: { tela: 'confirmar-email' }, children: [] },
    { path: 'redefinir-senha', title: 'Criar uma senha nova | DayFlow', data: { tela: 'redefinir-senha' }, children: [] },
  ] },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard, contaCarregadaGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Hoje | DayFlow',
        data: { titulo: 'Hoje', seletorDeEspaco: true },
        loadComponent: () => import('./features/hoje/hoje').then((modulo) => modulo.Hoje),
      },
      {
        path: 'atividades',
        title: 'Atividades | DayFlow',
        data: { titulo: 'Atividades', seletorDeEspaco: true },
        loadComponent: () =>
          import('./features/atividades/atividades').then((modulo) => modulo.AtividadesTela),
      },
      {
        path: 'calendario',
        title: 'Calendário | DayFlow',
        data: { titulo: 'Calendário', seletorDeEspaco: true },
        loadComponent: () =>
          import('./features/calendario/calendario').then((modulo) => modulo.CalendarioTela),
      },
      {
        path: 'metas',
        title: 'Metas e sonhos | DayFlow',
        data: { titulo: 'Metas e sonhos', seletorDeEspaco: true },
        loadComponent: () => import('./features/metas/metas').then((modulo) => modulo.MetasTela),
      },
      {
        path: 'desempenho',
        title: 'Desempenho | DayFlow',
        data: { titulo: 'Desempenho' },
        loadComponent: () => import('./features/desempenho/desempenho').then((modulo) => modulo.DesempenhoTela),
      },
      {
        path: 'avisos',
        title: 'Avisos | DayFlow',
        data: { titulo: 'Avisos', seletorDeEspaco: true },
        loadComponent: () => import('./features/avisos/avisos').then((modulo) => modulo.AvisosTela),
      },
      {
        path: 'checklists',
        title: 'Checklists | DayFlow',
        data: { titulo: 'Checklists', seletorDeEspaco: true },
        loadComponent: () => import('./features/checklists/checklists').then((modulo) => modulo.ChecklistsTela),
      },
      {
        path: 'financas',
        title: 'Finanças | DayFlow',
        data: { titulo: 'Finanças', seletorDeEspaco: true },
        loadComponent: () => import('./features/financas/financas').then((modulo) => modulo.FinancasTela),
      },
      {
        path: 'configuracao',
        title: 'Configuração | DayFlow',
        data: { titulo: 'Configuração' },
        loadComponent: () =>
          import('./features/configuracao/configuracao').then((modulo) => modulo.Configuracao),
      },
      {
        path: 'aparencia',
        title: 'Aparência | DayFlow',
        data: { titulo: 'Aparência' },
        loadComponent: () =>
          import('./features/aparencia/aparencia').then((modulo) => modulo.AparenciaTela),
      },
      {
        path: 'mais',
        title: 'Mais | DayFlow',
        data: { titulo: 'Mais' },
        loadComponent: () => import('./features/mais/mais').then((modulo) => modulo.MaisTela),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
