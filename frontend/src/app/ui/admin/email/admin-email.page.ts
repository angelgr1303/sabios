import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defaultError } from '@domain/function/bus.helper';

@Component({
  selector: 'app-admin-email',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Email Broadcast"
      subtitle="Envía un correo a todos los usuarios con notificaciones por email activadas.">
    </app-admin-page-header>

    <div class="admin-card admin-pad">
      <div class="space-y-4">
        <div>
          <label class="admin-label">Asunto</label>
          <input type="text" [(ngModel)]="subject" placeholder="Novedades Sabios"
                 class="admin-input" maxlength="120" />
        </div>
        <div>
          <label class="admin-label">Mensaje</label>
          <textarea [(ngModel)]="body" placeholder="Escribe el contenido del correo..."
                    class="admin-input" rows="6" maxlength="2000"></textarea>
          <div class="admin-hint">Los saltos de línea se respetan en el email.</div>
        </div>
        <div>
          <label class="admin-label">URL del botón (opcional)</label>
          <input type="text" [(ngModel)]="ctaUrl" placeholder="/home/matches"
                 class="admin-input" />
        </div>
        <div>
          <label class="admin-label">Texto del botón (opcional)</label>
          <input type="text" [(ngModel)]="ctaLabel" placeholder="Abrir Sabios"
                 class="admin-input" maxlength="40" />
        </div>

        <button type="button"
          [disabled]="!subject.trim() || !body.trim() || sending"
          (click)="send()"
          class="admin-btn admin-btn--primary w-full justify-center">
          <ion-icon [name]="sending ? 'hourglass-outline' : 'mail'" class="text-lg"></ion-icon>
          {{ sending ? 'Enviando...' : 'Enviar a todos' }}
        </button>

        @if (result) {
          <p class="admin-status">
            <ion-icon name="checkmark-circle" class="admin-status__ok"></ion-icon>
            Enviado a <strong>{{ result.sent }}</strong> usuarios.
          </p>
        }
      </div>
    </div>
  `,
  styles: [`
    .admin-card { background: #fff; border-radius: 14px; box-shadow: 0 6px 18px rgba(15,23,42,0.06); }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-pad { padding: 18px; }
    .admin-label { display: block; font-size: 13px; font-weight: 700; margin-bottom: 6px; color: #0b1d3a; }
    :host-context(.dark) .admin-label { color: #e2e8f0; }
    .admin-input {
      width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #e2e8f0;
      background: #f8fafc; font-size: 14px; font-weight: 600; color: #0b1d3a; outline: none;
    }
    .admin-input:focus { border-color: #f4c95d; box-shadow: 0 0 0 3px rgba(244,201,93,0.2); }
    :host-context(.dark) .admin-input { background: #0f172a; border-color: #334155; color: #e2e8f0; }
    textarea.admin-input { resize: vertical; }
    .admin-hint { font-size: 11px; color: #94a3b8; margin-top: 4px; }
    .admin-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 12px 16px; border-radius: 10px;
      font-weight: 800; font-size: 14px; cursor: pointer; border: none;
    }
    .admin-btn[disabled] { opacity: 0.5; cursor: not-allowed; }
    .admin-btn--primary {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a; box-shadow: 0 6px 14px rgba(244,201,93,0.35);
    }
    .admin-status { display: flex; align-items: center; gap: 8px; color: #15803d; font-size: 14px; margin-top: 8px; }
    .admin-status__ok { font-size: 18px; }
  `],
})
export class AdminEmailPage extends BasePage {
  private readonly admin = inject(AdminApi);

  public subject = '';
  public body = '';
  public ctaUrl = '/home/matches';
  public ctaLabel = 'Abrir Sabios';
  public sending = false;
  public result: { sent: number } | null = null;

  protected async send(): Promise<void> {
    if (!this.subject.trim() || !this.body.trim()) return;
    const confirmed = await this.alert.confirm(
      'Enviar email masivo',
      `Se enviará un correo a todos los usuarios con notificaciones activadas. ¿Continuar?`,
    );
    if (!confirmed) return;
    this.sending = true;
    this.result = null;
    this.cdr.markForCheck();
    try {
      const res = await this.admin.broadcastEmail({
        subject: this.subject.trim(),
        body: this.body.trim(),
        ctaUrl: this.ctaUrl.trim(),
        ctaLabel: this.ctaLabel.trim(),
      });
      this.result = { sent: res.sent };
      await this.toast.show(`Enviado a ${res.sent} usuarios`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.sending = false;
      this.cdr.markForCheck();
    }
  }
}
