import { Routes } from '@angular/router';

export const userRoutes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('@app/ui/user/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
];
