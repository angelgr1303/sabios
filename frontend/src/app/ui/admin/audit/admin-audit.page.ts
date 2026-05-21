import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';

/**
 * Placeholder for the Audit page. The {@code audit_log} table is owned by the
 * security agent — once it lands we'll wire the real endpoint, until then we
 * surface a clear "coming soon" card so admins don't think the route is
 * broken.
 */
@Component({
  selector: 'app-admin-audit',
  standalone: true,
  imports: [CommonModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Audit log"
      subtitle="Trazabilidad de acciones admin.">
    </app-admin-page-header>

    <div class="admin-card admin-pad admin-coming">
      <div class="admin-coming__icon">
        <ion-icon name="hourglass-outline"></ion-icon>
      </div>
      <h2 class="admin-coming__title">Disponible cuando termine la integración</h2>
      <p class="admin-coming__desc">
        El registro de auditoría se conectará en cuanto el equipo de
        seguridad termine la tabla {{ '{' }}audit_log{{ '}' }}. Mientras tanto, todas
        las acciones admin se registran en los logs del backend
        ({{ '{' }}sabios-backend.log{{ '}' }}).
      </p>
    </div>
  `,
  styles: [`
    .admin-card {
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
    }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-pad { padding: 36px 24px; }

    .admin-coming {
      text-align: center;
      max-width: 480px;
      margin: 40px auto;
    }
    .admin-coming__icon {
      width: 64px; height: 64px;
      border-radius: 16px;
      margin: 0 auto 14px;
      background: rgba(244, 201, 93, 0.18);
      color: #b58000;
      display: flex; align-items: center; justify-content: center;
      font-size: 30px;
    }
    .admin-coming__title {
      font-family: var(--sabios-font-display, inherit);
      font-size: 20px; font-weight: 800; letter-spacing: -0.01em;
      margin: 0 0 8px;
    }
    .admin-coming__desc { color: #64748b; font-size: 14px; }
    :host-context(.dark) .admin-coming__desc { color: #94a3b8; }
  `],
})
export class AdminAuditPage {}
