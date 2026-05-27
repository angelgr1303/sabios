import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);

  const boot = document.getElementById('_boot');
  if (boot) {
    boot.innerHTML =
      '<div style="font-size:2.5rem">⚠️</div>' +
      '<div style="font-size:1.1rem;font-weight:700">Error al cargar</div>' +
      '<a href="/" style="margin-top:1rem;padding:.75rem 2rem;background:#2563eb;color:#fff;' +
      'border-radius:.5rem;text-decoration:none;font-weight:600">Reintentar</a>';
    boot.style.display = 'flex';
  }
});
