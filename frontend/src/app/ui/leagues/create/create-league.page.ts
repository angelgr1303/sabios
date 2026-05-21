import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { uuid } from '@domain/function/uuid.helper';
import { defaultError } from '@domain/function/bus.helper';

// TODO(merge): swap to the real `LeagueApi` + `CreateLeague` command.
// import { LeagueApi } from '@domain/service/api/league.api';
// import { CreateLeague } from '@domain/command/league/create-league.command';
interface CreateLeague {
  id: string;
  name: string;
  crestEmoji: string;
  bannerColor: 'primary' | 'accent' | 'success' | 'danger';
}

function emptyCreateLeague(): CreateLeague {
  return { id: uuid(), name: '', crestEmoji: '⚽', bannerColor: 'primary' };
}

const BANNER_PRESETS: { key: CreateLeague['bannerColor']; label: string; color: string }[] = [
  { key: 'primary', label: 'Navy',    color: '#0b1d3a' },
  { key: 'accent',  label: 'Oro',     color: '#f4c95d' },
  { key: 'success', label: 'Verde',   color: '#1f9d55' },
  { key: 'danger',  label: 'Rojo',    color: '#dc2626' },
];

/**
 * Two-step wizard:
 *   1. Pick name + emoji crest + banner color.
 *   2. Review and confirm.
 *
 * On success: navigate to the new league's detail page and toast the invite
 * code so the owner can share it instantly.
 */
@Component({
  selector: 'app-create-league-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/home/leagues"></ion-back-button>
        </ion-buttons>
        <ion-title>Crear liga</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="max-w-md mx-auto flex flex-col gap-5">
        @if (step === 1) {
          <h2 class="text-lg font-semibold text-sabios-primary">Paso 1 — Detalles</h2>

          <form [formGroup]="form" class="flex flex-col gap-3">
            <ion-item lines="full">
              <ion-label position="stacked">Nombre</ion-label>
              <ion-input formControlName="name" placeholder="Mi peña del Mundial"></ion-input>
            </ion-item>
            <ion-item lines="full">
              <ion-label position="stacked">Emoji (1–4 caracteres)</ion-label>
              <ion-input formControlName="crestEmoji" maxlength="4" class="text-2xl"></ion-input>
            </ion-item>
            <div class="px-1">
              <div class="text-sm text-sabios-muted mb-2">Color del banner</div>
              <div class="grid grid-cols-4 gap-3">
                @for (preset of presets; track preset.key) {
                  <button
                    type="button"
                    class="aspect-square rounded-2xl border-4 transition-all"
                    [class.border-sabios-primary]="form.value.bannerColor === preset.key"
                    [class.border-transparent]="form.value.bannerColor !== preset.key"
                    [style.background]="preset.color"
                    (click)="setBanner(preset.key)"
                    [attr.aria-label]="preset.label">
                  </button>
                }
              </div>
            </div>
          </form>

          <ion-button expand="block" color="primary" (click)="next()" [disabled]="form.invalid">
            Siguiente
          </ion-button>
        }

        @if (step === 2) {
          <h2 class="text-lg font-semibold text-sabios-primary">Paso 2 — Confirmar</h2>

          <div class="sabios-card overflow-hidden">
            <div class="px-4 py-6 text-white flex items-center gap-4" [style.background]="reviewBanner()">
              <div class="text-5xl">{{ form.value.crestEmoji }}</div>
              <div>
                <div class="text-xs uppercase tracking-wider opacity-80">Tu liga</div>
                <div class="text-2xl font-bold">{{ form.value.name }}</div>
              </div>
            </div>
            <div class="px-4 py-3 text-sm text-sabios-muted">
              Como propietario, podrás compartir el código de invitación tras la creación.
            </div>
          </div>

          <div class="flex gap-3">
            <ion-button expand="block" fill="outline" color="medium" (click)="back()">Atrás</ion-button>
            <ion-button expand="block" color="primary" (click)="submit()">Crear liga</ion-button>
          </div>
        }
      </div>
    </ion-content>
  `,
})
export class CreateLeaguePage extends BasePage implements OnInit {
  private readonly formBuilder = inject(FormBuilderService);
  // TODO(merge): private readonly leagueApi = inject(LeagueApi);

  public readonly presets = BANNER_PRESETS;
  public form!: FormGroup;
  public step: 1 | 2 = 1;
  private command: CreateLeague = emptyCreateLeague();

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'name', validators: [Validators.required, Validators.minLength(3), Validators.maxLength(60)] },
      { key: 'crestEmoji', validators: [Validators.required, Validators.maxLength(4)] },
      { key: 'bannerColor', validators: [Validators.required] },
    ]);
  }

  protected setBanner(key: CreateLeague['bannerColor']): void {
    this.form.patchValue({ bannerColor: key });
  }

  protected next(): void {
    if (this.form.invalid) return;
    this.step = 2;
  }

  protected back(): void {
    this.step = 1;
  }

  protected reviewBanner(): string {
    const preset = this.presets.find((p) => p.key === this.form.value.bannerColor);
    const c = preset?.color ?? '#0b1d3a';
    return `linear-gradient(135deg, ${c}, #1a3258)`;
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) return;
    const value = this.form.getRawValue() as CreateLeague;
    try {
      // TODO(merge): const created = await this.leagueApi.create(value);
      await this.loading.wrap(Promise.resolve(), 'Creando liga...');
      const inviteCode = 'XXXXXX'; // TODO(merge): real invite code from response.
      await this.toast.show(`Liga creada. Código: ${inviteCode}`, 'success', 5000);
      await this.router.navigate(['/leagues', value.id]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }
}
