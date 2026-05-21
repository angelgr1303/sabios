import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AuthApi } from '@domain/service/api/auth.api';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { defaultError } from '@domain/function/bus.helper';

// TODO(merge): sibling agent will add `UserApi`/`MeApi` for display-name edits.
// import { MeApi } from '@domain/service/api/me.api';

/**
 * Profile tab. Inline-editable display name, logout, and a small "Sobre Sabios"
 * blurb. All other settings live in dedicated pages reachable from here later.
 */
@Component({
  selector: 'app-home-me-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-title>Yo</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="flex flex-col items-center gap-3 py-6">
        <div class="w-24 h-24 rounded-full bg-sabios-primary text-white text-4xl font-bold flex items-center justify-center">
          {{ ((me?.displayName ?? me?.email) || '?').charAt(0).toUpperCase() }}
        </div>
        <div class="text-sabios-muted text-sm">{{ me?.email }}</div>
      </div>

      <ion-list inset="true" class="sabios-card">
        <ion-item>
          <ion-label position="stacked">Nombre visible</ion-label>
          @if (editingName) {
            <ion-input [formControl]="nameControl" placeholder="Tu nombre"></ion-input>
          } @else {
            <ion-text class="text-base font-semibold text-sabios-primary">{{ me?.displayName ?? me?.email }}</ion-text>
          }
          <ion-buttons slot="end">
            @if (editingName) {
              <ion-button color="success" (click)="saveName()" [disabled]="nameControl.invalid">Guardar</ion-button>
              <ion-button color="medium" (click)="cancelName()">Cancelar</ion-button>
            } @else {
              <ion-button color="primary" (click)="startEditingName()">Editar</ion-button>
            }
          </ion-buttons>
        </ion-item>
      </ion-list>

      <ion-list inset="true" class="sabios-card">
        <ion-item button="true" (click)="openAbout()">
          <ion-icon slot="start" name="information-circle-outline"></ion-icon>
          <ion-label>Sobre Sabios</ion-label>
        </ion-item>
        <ion-item button="true" detail="false" (click)="logout()">
          <ion-icon slot="start" name="log-out-outline" color="danger"></ion-icon>
          <ion-label color="danger">Cerrar sesión</ion-label>
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
export class HomeMePage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly bootstrap = inject(Bootstrap);

  public me: SessionUser | null = null;
  public editingName = false;
  public readonly nameControl = new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] });

  public ngOnInit(): void {
    this.subscribe(this.authApi.me$(), (me) => {
      this.me = me;
      if (!this.editingName) this.nameControl.setValue(me?.displayName ?? me?.email ?? '', { emitEvent: false });
    });
  }

  protected startEditingName(): void {
    this.nameControl.setValue(this.me?.displayName ?? this.me?.email ?? '');
    this.editingName = true;
  }

  protected cancelName(): void {
    this.editingName = false;
    this.nameControl.setValue(this.me?.displayName ?? this.me?.email ?? '');
  }

  protected async saveName(): Promise<void> {
    const newName = this.nameControl.value.trim();
    if (!newName) return;
    try {
      // TODO(merge): swap to `await this.meApi.updateDisplayName({ displayName: newName });`.
      await this.loading.wrap(Promise.resolve(), 'Guardando...');
      this.editingName = false;
      await this.toast.show('Nombre actualizado', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  protected async openAbout(): Promise<void> {
    await this.alert.show({
      header: 'Sobre Sabios',
      message:
        'Sabios — Porra del Mundial 2026.<br/><br/>Demuestra quién es el sabio del fútbol. Sin apuestas con dinero real: la "Liga PRO" desbloquea funciones, no premios.',
      buttons: ['Cerrar'],
    });
  }

  protected async logout(): Promise<void> {
    const confirmed = await this.alert.confirm('Cerrar sesión', '¿Seguro que quieres salir?');
    if (!confirmed) return;
    await this.authApi.logout();
    this.bootstrap.resetAllStores();
    await this.router.navigate(['/landing']);
  }
}
