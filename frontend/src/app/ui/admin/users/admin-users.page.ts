import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertController, IonicModule } from '@ionic/angular';

import { AdminApi, AdminPage, AdminUserRow } from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Admin Usuarios. Search box + paginated table + row actions.
 */
@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Usuarios"
      subtitle="Busca y gestiona cuentas. Acciones irreversibles, ten cuidado.">
    </app-admin-page-header>

    <div class="admin-toolbar">
      <div class="admin-search">
        <ion-icon name="search-outline"></ion-icon>
        <input
          type="search"
          placeholder="Buscar por email o nombre…"
          [(ngModel)]="query"
          (keydown.enter)="onSearch()" />
      </div>
      <button type="button" class="admin-btn admin-btn--primary" (click)="onSearch()">
        Buscar
      </button>
      <label class="admin-toolbar__check" style="display: inline-flex; align-items: center; gap: 6px; margin-left: 12px;">
        <input
          type="checkbox"
          [(ngModel)]="includeAnonymized"
          (change)="onToggleAnonymized()" />
        Mostrar borrados
      </label>
    </div>

    <div class="admin-card admin-table-wrap">
      <div *ngIf="busy" class="admin-empty">Cargando…</div>
      <table *ngIf="!busy && data" class="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Email</th>
            <th>Nombre</th>
            <th>Verificado</th>
            <th>Roles</th>
            <th>Ligas (own)</th>
            <th>Membresías</th>
            <th>Ligas (miembro)</th>
            <th>Predicciones</th>
            <th>SabiCoins</th>
            <th>Alta</th>
            <th class="admin-table__actions">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngIf="data.rows.length === 0">
            <td colspan="11" class="admin-empty">Sin resultados.</td>
          </tr>
          <tr *ngFor="let row of data.rows; trackBy: trackById">
            <td class="admin-mono">{{ row.id.slice(0, 8) }}</td>
            <td>{{ row.email }}</td>
            <td>{{ row.displayName }}</td>
            <td>
              <span class="admin-badge"
                    [class.admin-badge--green]="row.emailVerified"
                    [class.admin-badge--muted]="!row.emailVerified">
                {{ row.emailVerified ? 'Sí' : 'No' }}
              </span>
            </td>
            <td>
              <span *ngFor="let r of row.roles" class="admin-badge"
                    [class.admin-badge--gold]="r === 'ROLE_ADMIN'">
                {{ r === 'ROLE_ADMIN' ? 'admin' : (r === 'ROLE_USER' ? 'user' : r) }}
              </span>
            </td>
            <td>{{ row.leagueCount }}</td>
            <td>{{ row.membershipCount }}</td>
            <td>
              <span *ngFor="let name of row.leagues" class="admin-badge">
                {{ name }}
              </span>
              <span *ngIf="!row.leagues || row.leagues.length === 0" class="admin-badge admin-badge--muted">
                —
              </span>
            </td>
            <td>{{ row.predictionCount }}</td>
            <td><span class="admin-coins"><ion-icon name="sabicoin" style="width:15px;height:15px;vertical-align:-2px;"></ion-icon> {{ row.coinBalance }}</span></td>
            <td>{{ row.createdAt | date:'short' }}</td>
            <td class="admin-table__actions">
              <button
                type="button"
                class="admin-btn admin-btn--ghost"
                title="Ajustar SabiCoins"
                (click)="onAdjustCoins(row)">
                <ion-icon name="sabicoin" style="width:18px;height:18px;"></ion-icon>
              </button>
              <button
                *ngIf="!isAdmin(row)"
                type="button"
                class="admin-btn admin-btn--ghost"
                title="Conceder ROLE_ADMIN"
                (click)="onGrantAdmin(row)">
                <ion-icon name="ribbon-outline"></ion-icon>
              </button>
              <button
                *ngIf="isAdmin(row)"
                type="button"
                class="admin-btn admin-btn--ghost"
                title="Revocar ROLE_ADMIN"
                (click)="onRevokeAdmin(row)">
                <ion-icon name="ribbon"></ion-icon>
              </button>
              <button
                type="button"
                class="admin-btn admin-btn--danger"
                title="Anonimizar (RGPD)"
                (click)="onAnonymize(row)">
                <ion-icon name="trash-outline"></ion-icon>
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <div *ngIf="data" class="admin-pagination">
        <button
          type="button"
          class="admin-btn admin-btn--ghost"
          [disabled]="page <= 0"
          (click)="goPage(page - 1)">
          ← Anterior
        </button>
        <span>Página {{ page + 1 }} · {{ data.total }} resultados</span>
        <button
          type="button"
          class="admin-btn admin-btn--ghost"
          [disabled]="(page + 1) * size >= data.total"
          (click)="goPage(page + 1)">
          Siguiente →
        </button>
      </div>
    </div>
  `,
  styleUrls: ['../shared/admin-table.styles.css'],
  styles: [`
    .admin-coins { font-weight: 700; white-space: nowrap; color: #92400e; }
    :host-context(.dark) .admin-coins { color: #f4c95d; }
  `],
})
export class AdminUsersPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly alertController = inject(AlertController);

  public query = '';
  public page = 0;
  public size = 25;
  public includeAnonymized = false;
  public data: AdminPage<AdminUserRow> | null = null;
  public busy = true;

  public ngOnInit(): void {
    defer(async () => this.load());
  }

  protected onSearch(): void {
    this.page = 0;
    defer(async () => this.load());
  }

  protected onToggleAnonymized(): void {
    this.page = 0;
    defer(async () => this.load());
  }

  protected goPage(p: number): void {
    this.page = Math.max(0, p);
    defer(async () => this.load());
  }

  protected isAdmin(row: AdminUserRow): boolean {
    return row.roles?.includes('ROLE_ADMIN') ?? false;
  }

  protected async onGrantAdmin(row: AdminUserRow): Promise<void> {
    const ok = await this.alert.confirm(
      'Conceder admin',
      `¿Conceder ROLE_ADMIN a ${row.email}?`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.grantAdmin(row.id), 'Concediendo…');
      await this.toast.show('Admin concedido', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async onRevokeAdmin(row: AdminUserRow): Promise<void> {
    const ok = await this.alert.confirm(
      'Revocar admin',
      `¿Quitar ROLE_ADMIN a ${row.email}?`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.revokeAdmin(row.id), 'Revocando…');
      await this.toast.show('Admin revocado', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async onAnonymize(row: AdminUserRow): Promise<void> {
    const ok = await this.alert.confirm(
      'Anonimizar cuenta',
      `Esta acción anonimiza la cuenta ${row.email} y transfiere o borra sus ligas. No se puede deshacer. ¿Continuar?`,
    );
    if (!ok) return;
    try {
      await this.loading.wrap(this.admin.anonymizeUser(row.id), 'Anonimizando…');
      await this.toast.show('Cuenta anonimizada', 'success');
      await this.load();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async onAdjustCoins(row: AdminUserRow): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Ajustar SabiCoins',
      cssClass: ['alert-modal', 'sabios-alert-preline', 'sabios-alert-coin'],
      message: `Saldo actual de ${row.email}: ${row.coinBalance} SabiCoins. Introduce una cantidad con signo (positiva acredita, negativa descuenta).`,
      inputs: [
        { name: 'amount', type: 'number', placeholder: 'Cantidad (p.ej. 50 o -20)' },
        { name: 'reason', type: 'text', placeholder: 'Motivo (opcional)' },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Aplicar',
          handler: (values: { amount?: string; reason?: string }) => {
            const amount = Number(values?.amount);
            if (!Number.isFinite(amount) || amount === 0) {
              void this.toast.show('Introduce una cantidad distinta de 0', 'error');
              return false;
            }
            void this.applyCoinAdjust(row, Math.trunc(amount), (values?.reason || '').trim());
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  private async applyCoinAdjust(row: AdminUserRow, amount: number, reason: string): Promise<void> {
    try {
      const res = await this.loading.wrap(
        this.admin.adjustUserCoins(row.id, amount, reason || undefined),
        'Ajustando…',
      );
      row.coinBalance = res.balance;
      await this.toast.show(`Saldo actualizado: ${res.balance} SabiCoins`, 'success', 3000, 'sabicoin');
      this.cdr.markForCheck();
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected trackById(_idx: number, row: AdminUserRow): string {
    return row.id;
  }

  private async load(): Promise<void> {
    this.busy = true;
    try {
      this.data = await this.admin.users({
        q: this.query.trim(),
        page: this.page,
        size: this.size,
        includeAnonymized: this.includeAnonymized,
      });
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }
}
