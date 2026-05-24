import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AdminApi } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defaultError } from '@domain/function/bus.helper';

@Component({
  selector: 'app-admin-push',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Push Broadcast"
      subtitle="Envía una notificación a todos los usuarios con push activado.">
    </app-admin-page-header>

    <div class="admin-card admin-pad">
      <div class="space-y-4">
        <div>
          <label class="admin-label">Título</label>
          <input type="text" [(ngModel)]="title" placeholder="Sabios ⚽"
                 class="admin-input" maxlength="60" />
        </div>
        <div>
          <label class="admin-label">Mensaje</label>
          <textarea [(ngModel)]="body" placeholder="¡Nuevas predicciones disponibles!"
                    class="admin-input" rows="3" maxlength="200"></textarea>
        </div>
        <div>
          <label class="admin-label">URL destino (al pulsar la notificación)</label>
          <input type="text" [(ngModel)]="url" placeholder="/home/matches"
                 class="admin-input" />
        </div>

        <button type="button"
          [disabled]="!title.trim() || !body.trim() || sending"
          (click)="send()"
          class="admin-btn admin-btn--primary w-full justify-center">
          <ion-icon [name]="sending ? 'hourglass-outline' : 'send'" class="text-lg"></ion-icon>
          {{ sending ? 'Enviando...' : 'Enviar a todos' }}
        </button>

        @if (result) {
          <p class="admin-status">
            <ion-icon name="checkmark-circle" class="admin-status__ok"></ion-icon>
            Enviado a <strong>{{ result.sent }}</strong> dispositivos.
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
export class AdminPushPage extends BasePage {
  private readonly admin = inject(AdminApi);

  public title = 'Sabios ⚽';
  public body = '';
  public url = '/home/matches';
  public sending = false;
  public result: { sent: number } | null = null;

  protected async send(): Promise<void> {
    if (!this.title.trim() || !this.body.trim()) return;
    this.sending = true;
    this.result = null;
    this.cdr.markForCheck();
    try {
      const res = await this.admin.broadcastPush({
        title: this.title.trim(),
        body: this.body.trim(),
        url: this.url.trim() || '/home/matches',
      });
      this.result = { sent: res.sent };
      await this.toast.show(`Enviado a ${res.sent} dispositivos`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.sending = false;
      this.cdr.markForCheck();
    }
  }
}
