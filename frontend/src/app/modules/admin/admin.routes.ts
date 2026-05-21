import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  { path: '', redirectTo: 'example', pathMatch: 'full' },
  {
    path: 'example',
    loadComponent: () =>
      import('@app/ui/admin/example/example-list.page').then((m) => m.ExampleListPage),
  },
  {
    path: 'example/new',
    loadComponent: () =>
      import('@app/ui/admin/example/example-form.page').then((m) => m.ExampleFormPage),
  },
  {
    path: 'example/:id',
    loadComponent: () =>
      import('@app/ui/admin/example/example-form.page').then((m) => m.ExampleFormPage),
  },
];
