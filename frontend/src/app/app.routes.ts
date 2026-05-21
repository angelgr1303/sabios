import { Routes } from '@angular/router';
import { AdminGuard } from '@domain/security/admin.guard';
import { UserGuard } from '@domain/security/user.guard';

export const appRoutes: Routes = [
  { path: '', redirectTo: 'auth/login', pathMatch: 'full' },

  {
    path: 'auth',
    loadChildren: () => import('./modules/auth/auth.routes').then((m) => m.authRoutes),
  },

  {
    path: 'admin',
    canActivate: [AdminGuard],
    loadChildren: () => import('./modules/admin/admin.routes').then((m) => m.adminRoutes),
  },

  {
    path: 'user',
    canActivate: [UserGuard],
    loadChildren: () => import('./modules/user/user.routes').then((m) => m.userRoutes),
  },

  { path: '**', redirectTo: 'auth/login' },
];
