import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { uuid } from '@domain/function/uuid.helper';
import { defaultError } from '@domain/function/bus.helper';
import { LeagueApi } from '@domain/service/api/league.api';

interface CreateLeagueForm {
  id: string;
  name: string;
  crestEmoji: string;
  bannerColorKey: 'primary' | 'accent' | 'success' | 'danger';
}

function emptyCreateLeague(): CreateLeagueForm {
  return { id: uuid(), name: '', crestEmoji: '⚽', bannerColorKey: 'primary' };
}

const BANNER_PRESETS: { key: CreateLeagueForm['bannerColorKey']; label: string; color: string }[] = [
  { key: 'primary', label: 'Navy',    color: '#0b1d3a' },
  { key: 'accent',  label: 'Oro',     color: '#f4c95d' },
  { key: 'success', label: 'Verde',   color: '#1f9d55' },
  { key: 'danger',  label: 'Rojo',    color: '#dc2626' },
];

const EMOJI_SUGGESTIONS = ['⚽', '🏆', '🥇', '🔥', '🦁', '🐂', '🦅', '🐺', '⭐', '👑'];

/**
 * Two-step wizard:
 *   1. Pick name + emoji crest + banner color.
 *   2. Review and confirm.
 */
@Component({
  selector: 'app-create-league-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule, SabiosHeaderComponent, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header [title]="t('leagues.create.title')" backHref="/home/leagues"></app-sabios-header>
    <ion-content class="ion-padding">
      <div style="height: calc(60px + env(safe-area-inset-top, 0px));"></div>
      <div class="max-w-md mx-auto flex flex-col gap-5">
        <!-- Step indicator -->
        <div class="flex items-center gap-2 mt-1">
          <div class="flex-1 h-1.5 rounded-full"
               [class.bg-sabios-gold]="step >= 1"
               [class.bg-slate-200]="step < 1"></div>
          <div class="flex-1 h-1.5 rounded-full"
               [class.bg-sabios-gold]="step >= 2"
               [class.bg-slate-200]="step < 2"></div>
        </div>

        @if (step === 1) {
          <div>
            <p class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">{{ t('leagues.create.step1') }}</p>
            <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">{{ t('leagues.create.step1Title') }}</h2>
            <p class="text-sm text-sabios-muted mt-1">{{ t('leagues.create.step1Subtitle') }}</p>
          </div>

          <!-- Live preview card -->
          <div class="rounded-3xl overflow-hidden shadow-sabios-card ring-1 ring-black/5"
               [style.background]="livePreviewBanner()">
            <div class="px-5 py-5 text-white flex items-center gap-4">
              <div class="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-md ring-1 ring-white/25
                          flex items-center justify-center text-4xl shadow-sabios-card">
                {{ form.value.crestEmoji || '⚽' }}
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-[10px] uppercase tracking-[0.15em] opacity-70">{{ t('leagues.create.yourLeague') }}</p>
                <h3 class="font-display text-xl font-extrabold truncate">
                  {{ form.value.name || t('leagues.create.noName') }}
                </h3>
              </div>
            </div>
          </div>

          <form [formGroup]="form" class="flex flex-col gap-4">
            <!-- Name -->
            <label class="block">
              <span class="block text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-1.5">
                {{ t('leagues.create.nameLabel') }}
              </span>
              <input
                formControlName="name"
                [placeholder]="t('leagues.create.namePlaceholder')"
                class="w-full px-4 py-3 rounded-xl bg-white ring-1 ring-slate-200
                       focus:ring-2 focus:ring-sabios-accent outline-none
                       font-semibold text-sabios-primary transition-all" />
            </label>

            <!-- Emoji -->
            <div>
              <span class="block text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-1.5">
                {{ t('leagues.create.emojiLabel') }}
              </span>
              <div class="flex items-center gap-3">
                <input
                  formControlName="crestEmoji"
                  maxlength="4"
                  class="w-20 h-16 text-3xl text-center rounded-xl bg-white ring-1 ring-slate-200
                         focus:ring-2 focus:ring-sabios-accent outline-none" />
                <div class="flex flex-wrap gap-1.5 flex-1">
                  @for (e of emojis; track e) {
                    <button
                      type="button"
                      (click)="form.patchValue({ crestEmoji: e })"
                      class="w-10 h-10 rounded-lg text-2xl bg-white ring-1 ring-slate-200
                             hover:bg-sabios-bg hover:scale-110 active:scale-95 transition-all">
                      {{ e }}
                    </button>
                  }
                </div>
              </div>
            </div>

            <!-- Banner colour -->
            <div>
              <span class="block text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-1.5">
                {{ t('leagues.create.colorLabel') }}
              </span>
              <div class="grid grid-cols-4 gap-3">
                @for (preset of presets; track preset.key) {
                  <button
                    type="button"
                    (click)="setBanner(preset.key)"
                    [class.ring-sabios-primary]="form.value.bannerColorKey === preset.key"
                    [class.ring-transparent]="form.value.bannerColorKey !== preset.key"
                    [style.background]="'linear-gradient(135deg, ' + preset.color + ', ' + darken(preset.color, 0.35) + ')'"
                    class="aspect-square rounded-2xl ring-4 hover:scale-105 active:scale-95
                           transition-transform shadow-sabios-card relative overflow-hidden"
                    [attr.aria-label]="preset.label">
                    @if (form.value.bannerColorKey === preset.key) {
                      <span class="absolute inset-0 flex items-center justify-center text-white text-2xl">
                        ✓
                      </span>
                    }
                  </button>
                }
              </div>
            </div>
          </form>

          <button
            type="button"
            (click)="next()"
            [disabled]="form.invalid"
            class="w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed
                   inline-flex items-center justify-center gap-2">
            {{ t('common.next') }}
            <ion-icon name="arrow-forward"></ion-icon>
          </button>
        }

        @if (step === 2) {
          <div>
            <p class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">{{ t('leagues.create.step2') }}</p>
            <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">{{ t('leagues.create.step2Title') }}</h2>
            <p class="text-sm text-sabios-muted mt-1">{{ t('leagues.create.step2Subtitle') }}</p>
          </div>

          <div class="rounded-3xl overflow-hidden shadow-sabios-card ring-1 ring-black/5">
            <div class="relative px-5 py-8 text-white" [style.background]="reviewBanner()">
              <div class="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>
              <div class="relative flex flex-col items-center text-center gap-3">
                <div class="text-6xl">{{ form.value.crestEmoji }}</div>
                <div>
                  <p class="text-[10px] uppercase tracking-[0.15em] opacity-70">{{ t('leagues.create.yourLeague') }}</p>
                  <h3 class="font-display text-2xl font-extrabold">{{ form.value.name }}</h3>
                </div>
              </div>
            </div>
            <div class="px-5 py-4 bg-white text-sm text-sabios-muted">
              {{ t('leagues.create.ownerNote') }}
            </div>
          </div>

          <div class="flex gap-3">
            <button
              type="button"
              (click)="back()"
              class="flex-1 py-3.5 rounded-2xl bg-white ring-1 ring-slate-200 text-sabios-primary
                     font-bold hover:bg-sabios-bg active:scale-[0.98] transition-all">
              {{ t('common.back') }}
            </button>
            <button
              type="button"
              (click)="submit()"
              class="flex-1 py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              {{ t('leagues.create.submit') }}
            </button>
          </div>
        }
      </div>
    </ion-content>
    </ng-container>
  `,
})
export class CreateLeaguePage extends BasePage implements OnInit {
  private readonly formBuilder = inject(FormBuilderService);
  private readonly leagueApi = inject(LeagueApi);
  private readonly transloco = inject(TranslocoService);

  public readonly presets = BANNER_PRESETS;
  public readonly emojis = EMOJI_SUGGESTIONS;
  public form!: FormGroup;
  public step: 1 | 2 = 1;
  private command: CreateLeagueForm = emptyCreateLeague();

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'name', validators: [Validators.required, Validators.minLength(3), Validators.maxLength(60)] },
      { key: 'crestEmoji', validators: [Validators.required, Validators.maxLength(4)] },
      { key: 'bannerColorKey', validators: [Validators.required] },
    ]);
  }

  protected setBanner(key: CreateLeagueForm['bannerColorKey']): void {
    this.form.patchValue({ bannerColorKey: key });
  }

  protected next(): void {
    if (this.form.invalid) return;
    this.step = 2;
  }

  protected back(): void {
    this.step = 1;
  }

  protected livePreviewBanner(): string {
    return this.reviewBanner();
  }

  protected reviewBanner(): string {
    const preset = this.presets.find((p) => p.key === this.form.value.bannerColorKey);
    const c = preset?.color ?? '#0b1d3a';
    return `linear-gradient(135deg, ${c}, ${this.darken(c, 0.35)})`;
  }

  protected darken(hex: string, factor: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean, 16);
    const r = Math.max(0, Math.round(((num >> 16) & 0xff) * (1 - factor)));
    const g = Math.max(0, Math.round(((num >> 8) & 0xff) * (1 - factor)));
    const b = Math.max(0, Math.round((num & 0xff) * (1 - factor)));
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) return;
    const value = this.form.getRawValue() as CreateLeagueForm;
    const preset = this.presets.find((p) => p.key === value.bannerColorKey);
    const bannerHex = preset?.color ?? '#0b1d3a';
    try {
      await this.loading.wrap(
        this.leagueApi.create({
          id: value.id,
          name: value.name,
          crestEmoji: value.crestEmoji,
          bannerColor: bannerHex,
        }),
        'Creando liga...',
      );
      await this.toast.show(this.transloco.translate('leagues.create.createdToast'), 'success', 4000);
      await this.router.navigate(['/leagues', value.id]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }
}
