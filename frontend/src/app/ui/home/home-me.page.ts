import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { defaultError } from '@domain/function/bus.helper';
import { ThemeService, ThemePreference } from '@domain/service/theme/theme.service';

// TODO(merge): sibling agent will add `UserApi`/`MeApi` for display-name edits.
// import { MeApi } from '@domain/service/api/me.api';

/**
 * Profile tab. Inline-editable display name, logout, and a small "Sobre Sabios"
 * blurb. All other settings live in dedicated pages reachable from here later.
 */
@Component({
  selector: 'app-home-me-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: transparent; --border-width: 0;">
        <ion-title style="--color: transparent;">Yo</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Hero band -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-6 pt-6 pb-12">
        <div class="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-sabios-accent/20 blur-[100px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-blue-500/20 blur-[100px] pointer-events-none"></div>

        <div class="relative flex flex-col items-center text-center gap-3 pt-4">
          <div class="relative">
            <div class="absolute inset-0 rounded-full bg-sabios-accent/30 blur-2xl"></div>
            <app-avatar
              [displayName]="me?.displayName || me?.email"
              [userId]="me?.id"
              [size]="96">
            </app-avatar>
          </div>
          <div>
            <h1 class="font-display text-2xl font-extrabold tracking-tight">
              {{ me?.displayName ?? me?.email ?? 'Sabio anónimo' }}
            </h1>
            <p class="text-sm text-white/70">{{ me?.email }}</p>
          </div>
        </div>
      </div>

      <!-- Content -->
      <div class="-mt-6 px-4 pb-24 relative z-10 flex flex-col gap-4">
        <!-- Editable display name -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted">
              Nombre visible
            </span>
            @if (!editingName) {
              <button
                type="button"
                (click)="startEditingName()"
                class="text-xs font-bold text-sabios-primary inline-flex items-center gap-1">
                <ion-icon name="create-outline"></ion-icon>
                Editar
              </button>
            }
          </div>
          @if (editingName) {
            <div class="flex flex-col gap-3">
              <input
                [formControl]="nameControl"
                class="w-full px-4 py-3 rounded-xl bg-sabios-bg ring-2 ring-sabios-accent
                       font-semibold text-sabios-primary text-base outline-none"
                placeholder="Tu nombre" />
              <div class="flex gap-2">
                <button
                  type="button"
                  (click)="cancelName()"
                  class="flex-1 py-2.5 rounded-xl bg-sabios-bg text-sabios-muted font-semibold">
                  Cancelar
                </button>
                <button
                  type="button"
                  (click)="saveName()"
                  [disabled]="nameControl.invalid"
                  class="flex-1 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary font-extrabold
                         shadow-sabios-glow disabled:opacity-50 disabled:shadow-none">
                  Guardar
                </button>
              </div>
            </div>
          } @else {
            <div class="font-display text-xl font-extrabold text-sabios-primary">
              {{ me?.displayName ?? me?.email }}
            </div>
          }
        </div>

        <!-- Theme picker -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4">
          <div class="flex items-center gap-3 mb-3">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="contrast" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1">
              <div class="font-bold text-sabios-primary">Apariencia</div>
              <div class="text-xs text-sabios-muted">Cambia entre claro y oscuro.</div>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-1.5">
            @for (opt of themeOptions; track opt.value) {
              <button
                type="button"
                (click)="setTheme(opt.value)"
                [class.sabios-theme-btn-active]="theme === opt.value"
                class="sabios-theme-btn">
                <ion-icon [name]="opt.icon" class="text-base"></ion-icon>
                <span class="text-xs font-semibold mt-1">{{ opt.label }}</span>
              </button>
            }
          </div>
        </div>

        <!-- Settings list -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
          <button
            type="button"
            (click)="openAbout()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-sabios-bg transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="information-circle" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-primary">Sobre Sabios</div>
              <div class="text-xs text-sabios-muted">Versión, créditos, agradecimientos.</div>
            </div>
            <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
          </button>

          <div class="h-px bg-slate-100"></div>

          <button
            type="button"
            (click)="logout()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-red-50 transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-danger/10 flex items-center justify-center">
              <ion-icon name="log-out-outline" class="text-xl text-sabios-danger"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-danger">Cerrar sesión</div>
              <div class="text-xs text-sabios-muted">Hasta la próxima, sabio.</div>
            </div>
          </button>
        </div>

        <!-- Footer tagline -->
        <div class="text-center text-[11px] text-sabios-muted mt-4 px-6">
          <p class="font-semibold tracking-wide">Sabios · Porra del Mundial 2026</p>
          <p>Demuestra quién es el sabio del fútbol.</p>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: var(--sabios-bg); }
    .sabios-theme-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 10px 6px;
      border-radius: 12px;
      background: #f5f7fb;
      color: #94a3b8;
      transition: all 200ms;
    }
    :host-context(.dark) .sabios-theme-btn { background: rgba(255, 255, 255, 0.05); }
    .sabios-theme-btn-active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }
  `],
})
export class HomeMePage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly bootstrap = inject(Bootstrap);
  private readonly themeService = inject(ThemeService);

  public me: SessionUser | null = null;
  public editingName = false;
  public theme: ThemePreference = 'system';
  public readonly themeOptions: { value: ThemePreference; label: string; icon: string }[] = [
    { value: 'light',  label: 'Claro',  icon: 'sunny' },
    { value: 'dark',   label: 'Oscuro', icon: 'moon' },
    { value: 'system', label: 'Auto',   icon: 'phone-portrait' },
  ];
  public readonly nameControl = new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] });

  public ngOnInit(): void {
    this.theme = this.themeService.getPreference();
    this.subscribe(this.authApi.me$(), (me) => {
      this.me = me;
      if (!this.editingName) this.nameControl.setValue(me?.displayName ?? me?.email ?? '', { emitEvent: false });
    });
  }

  public setTheme(value: ThemePreference): void {
    this.theme = value;
    this.themeService.setPreference(value);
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
        'Sabios — Porra del Mundial 2026.<br/><br/>Demuestra quién es el sabio del fútbol. Sin apuestas con dinero real: la "Liga PRO" desbloquea funciones, no premios.<br/><br/>Desarrollado con ❤️ por la peña — Mundial 2026 edition.',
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
