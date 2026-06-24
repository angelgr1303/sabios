import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { LeagueConfigFormComponent } from '@app/ui/leagues/shared/league-config-form.component';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { uuid } from '@domain/function/uuid.helper';
import { defaultError } from '@domain/function/bus.helper';
import { LeagueApi } from '@domain/service/api/league.api';
import { CompetitionCode, SPLIT_CHOICES } from '@domain/model/league.model';

interface CreateLeagueForm {
  id: string;
  name: string;
  crestEmoji: string;
  bannerColorKey: 'primary' | 'accent' | 'success' | 'danger';
}

function emptyCreateLeagueForm(): CreateLeagueForm {
  return { id: uuid(), name: '', crestEmoji: '⚽', bannerColorKey: 'primary' };
}

const BANNER_PRESETS: { key: CreateLeagueForm['bannerColorKey']; label: string; color: string }[] = [
  { key: 'primary', label: 'Navy',    color: '#0b1d3a' },
  { key: 'accent',  label: 'Oro',     color: '#f4c95d' },
  { key: 'success', label: 'Verde',   color: '#1f9d55' },
  { key: 'danger',  label: 'Rojo',    color: '#dc2626' },
];

const EMOJI_SUGGESTIONS = ['⚽', '🏆', '🥇', '🔥', '🦁', '🐂', '🦅', '🐺', '⭐', '👑'];

/** Selectable competitions in the new flow (World Cup is hidden / legacy-only). */
interface CompetitionOption {
  code: CompetitionCode;
  nameKey: string;
  descKey: string;
  emoji: string;
}

const COMPETITION_OPTIONS: CompetitionOption[] = [
  { code: 'PD', nameKey: 'leagues.create.laliga',    descKey: 'leagues.create.laligaDesc',    emoji: '🇪🇸' },
  { code: 'CL', nameKey: 'leagues.create.champions', descKey: 'leagues.create.championsDesc', emoji: '⭐' },
];

type WizardStep = 1 | 2 | 3 | 4;
const TOTAL_STEPS = 4;

/**
 * Four-step league creation wizard:
 *   1. Competition — pick LaLiga (PD) or Champions (CL).
 *   2. Details — name + emoji crest + banner color.
 *   3. Config — initial per-league settings (SabiCoins), or "configurar más tarde".
 *   4. Review — confirm competition + coins state, then create.
 */
@Component({
  selector: 'app-create-league-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule, SabiosHeaderComponent, LeagueConfigFormComponent, AnimateInDirective, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header [title]="t('leagues.create.title')" backHref="/home/leagues"></app-sabios-header>
    <ion-content class="ion-padding">
      <div style="height: calc(60px + env(safe-area-inset-top, 0px));"></div>
      <div class="max-w-md mx-auto flex flex-col gap-5">
        <!-- Step indicator -->
        <div class="flex items-center gap-2 mt-1">
          @for (s of stepBars; track s) {
            <div class="flex-1 h-1.5 rounded-full"
                 [class.bg-sabios-gold]="step >= s"
                 [class.bg-slate-200]="step < s"></div>
          }
        </div>

        <!-- STEP 1: Competition -->
        @if (step === 1) {
          <div appAnimateIn variant="slide" [animateInIndex]="0">
            <p class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">{{ stepLabel() }}</p>
            <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">{{ t('leagues.create.competitionTitle') }}</h2>
            <p class="text-sm text-sabios-muted mt-1">{{ t('leagues.create.competitionSubtitle') }}</p>
          </div>

          <div appAnimateIn variant="slide" [animateInIndex]="1" class="flex flex-col gap-3">
            @for (c of competitions; track c.code) {
              <button
                type="button"
                (click)="selectCompetition(c.code)"
                [class.ring-sabios-primary]="competitionCode === c.code"
                [class.ring-2]="competitionCode === c.code"
                [class.ring-slate-200]="competitionCode !== c.code"
                [class.ring-1]="competitionCode !== c.code"
                class="flex items-center gap-4 rounded-2xl bg-white px-4 py-4 text-left
                       hover:bg-sabios-bg active:scale-[0.98] transition-all shadow-sabios-card">
                <div class="w-12 h-12 rounded-xl bg-sabios-bg flex items-center justify-center text-2xl shrink-0">
                  {{ c.emoji }}
                </div>
                <div class="flex-1 min-w-0">
                  <p class="font-display font-extrabold text-sabios-primary">{{ t(c.nameKey) }}</p>
                  <p class="text-xs text-sabios-muted">{{ t(c.descKey) }}</p>
                </div>
                @if (competitionCode === c.code) {
                  <ion-icon name="checkmark-circle" class="text-sabios-success text-2xl"></ion-icon>
                }
              </button>
            }
          </div>

          <button
            type="button"
            (click)="next()"
            [disabled]="!competitionCode"
            class="w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed
                   inline-flex items-center justify-center gap-2">
            {{ t('common.next') }}
            <ion-icon name="arrow-forward"></ion-icon>
          </button>
        }

        <!-- STEP 2: Details -->
        @if (step === 2) {
          <div appAnimateIn variant="slide" [animateInIndex]="0">
            <p class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">{{ stepLabel() }}</p>
            <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">{{ t('leagues.create.detailsTitle') }}</h2>
            <p class="text-sm text-sabios-muted mt-1">{{ t('leagues.create.detailsSubtitle') }}</p>
          </div>

          <!-- Live preview card -->
          <div appAnimateIn variant="slide" [animateInIndex]="1"
               class="rounded-3xl overflow-hidden shadow-sabios-card ring-1 ring-black/5"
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
              (click)="next()"
              [disabled]="form.invalid"
              class="flex-1 py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all
                     disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed
                     inline-flex items-center justify-center gap-2">
              {{ t('common.next') }}
              <ion-icon name="arrow-forward"></ion-icon>
            </button>
          </div>
        }

        <!-- STEP 3: Config -->
        @if (step === 3) {
          <div appAnimateIn variant="slide" [animateInIndex]="0">
            <p class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">{{ stepLabel() }}</p>
            <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">{{ t('leagues.create.configTitle') }}</h2>
            <p class="text-sm text-sabios-muted mt-1">{{ t('leagues.create.configSubtitle') }}</p>
          </div>

          <app-league-config-form
            [coinsEnabled]="coinsEnabled"
            (coinsEnabledChange)="coinsEnabled = $event">
          </app-league-config-form>

          <!-- Season splits (tramos) — LaLiga (PD) only -->
          @if (showSplits()) {
            <div class="rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3
                        dark:bg-slate-800 dark:ring-slate-700">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center text-xl shrink-0">
                  🗓️
                </div>
                <div class="flex-1 min-w-0">
                  <p class="font-bold text-sabios-primary dark:text-white">{{ t('leagues.config.splitsTitle') }}</p>
                  <p class="text-xs text-sabios-muted mt-0.5">{{ t('leagues.config.splitsHint') }}</p>
                </div>
              </div>
              <div class="grid grid-cols-3 gap-2 mt-3">
                @for (s of splitChoices; track s) {
                  <button
                    type="button"
                    (click)="splits = s"
                    [class.ring-sabios-primary]="splits === s"
                    [class.ring-2]="splits === s"
                    [class.ring-slate-200]="splits !== s"
                    [class.ring-1]="splits !== s"
                    class="py-2.5 rounded-xl text-sm font-bold text-sabios-primary
                           dark:text-white hover:bg-sabios-bg active:scale-[0.97] transition-all">
                    {{ t('leagues.config.splitsOption' + s) }}
                  </button>
                }
              </div>
            </div>
          }

          <button
            type="button"
            (click)="configureLater()"
            class="w-full py-3 rounded-2xl bg-white ring-1 ring-slate-200 text-sabios-muted
                   font-bold hover:bg-sabios-bg active:scale-[0.98] transition-all
                   inline-flex items-center justify-center gap-2">
            <ion-icon name="time-outline"></ion-icon>
            {{ t('leagues.create.configureLater') }}
          </button>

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
              (click)="next()"
              class="flex-1 py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all
                     inline-flex items-center justify-center gap-2">
              {{ t('common.next') }}
              <ion-icon name="arrow-forward"></ion-icon>
            </button>
          </div>
        }

        <!-- STEP 4: Review -->
        @if (step === 4) {
          <div appAnimateIn variant="slide" [animateInIndex]="0">
            <p class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">{{ stepLabel() }}</p>
            <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">{{ t('leagues.create.reviewTitle') }}</h2>
            <p class="text-sm text-sabios-muted mt-1">{{ t('leagues.create.reviewSubtitle') }}</p>
          </div>

          <div appAnimateIn variant="pop" [animateInIndex]="1"
               class="rounded-3xl overflow-hidden shadow-sabios-card ring-1 ring-black/5">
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
            <div class="bg-white divide-y divide-slate-100">
              <!-- Competition -->
              <div class="px-5 py-3 flex items-center justify-between">
                <span class="text-sm text-sabios-muted">{{ t('leagues.create.competitionLabel') }}</span>
                <span class="text-sm font-bold text-sabios-primary inline-flex items-center gap-1.5">
                  {{ selectedCompetition()?.emoji }} {{ t(selectedCompetition()?.nameKey || '') }}
                </span>
              </div>
              <!-- Coins -->
              <div class="px-5 py-3 flex items-center justify-between">
                <span class="text-sm text-sabios-muted">{{ t('leagues.config.coinsToggle') }}</span>
                <span class="text-sm font-bold inline-flex items-center gap-1.5"
                      [class.text-sabios-success]="coinsEnabled"
                      [class.text-sabios-muted]="!coinsEnabled">
                  <ion-icon [name]="coinsEnabled ? 'checkmark-circle' : 'remove-circle-outline'"></ion-icon>
                  {{ coinsEnabled ? t('common.on') : t('common.off') }}
                </span>
              </div>
              <!-- Splits — LaLiga (PD) only -->
              @if (showSplits()) {
              <div class="px-5 py-3 flex items-center justify-between">
                <span class="text-sm text-sabios-muted">{{ t('leagues.config.splitsTitle') }}</span>
                <span class="text-sm font-bold text-sabios-primary">
                  {{ t('leagues.config.splitsOption' + splits) }}
                </span>
              </div>
              }
              <div class="px-5 py-4 text-sm text-sabios-muted">
                {{ t('leagues.create.ownerNote') }}
              </div>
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
  public readonly competitions = COMPETITION_OPTIONS;
  public readonly splitChoices = SPLIT_CHOICES;
  public readonly stepBars = Array.from({ length: TOTAL_STEPS }, (_, i) => (i + 1) as WizardStep);

  public form!: FormGroup;
  public step: WizardStep = 1;
  /** Default to a real competition (LaLiga) so submit always has one. */
  public competitionCode: CompetitionCode = 'PD';
  public coinsEnabled = false;
  /** Season tramos: 1 (none) | 3 | 4. Club-only; default no tramos. */
  public splits = 1;
  private command: CreateLeagueForm = emptyCreateLeagueForm();

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'name', validators: [Validators.required, Validators.minLength(3), Validators.maxLength(60)] },
      { key: 'crestEmoji', validators: [Validators.required, Validators.maxLength(4)] },
      { key: 'bannerColorKey', validators: [Validators.required] },
    ]);
  }

  protected stepLabel(): string {
    return this.transloco.translate('leagues.create.stepOf', { current: this.step, total: TOTAL_STEPS });
  }

  protected selectCompetition(code: CompetitionCode): void {
    this.competitionCode = code;
    // Tramos exist only for LaLiga (PD). Switching to Champions clears any
    // selected split so we never submit a tramo count CL doesn't support.
    if (!this.showSplits()) {
      this.splits = 1;
    }
  }

  /** Tramos are a LaLiga-only (PD) feature — hidden for Champions in the wizard. */
  protected showSplits(): boolean {
    return this.competitionCode === 'PD';
  }

  protected selectedCompetition(): CompetitionOption | undefined {
    return this.competitions.find((c) => c.code === this.competitionCode);
  }

  protected setBanner(key: CreateLeagueForm['bannerColorKey']): void {
    this.form.patchValue({ bannerColorKey: key });
  }

  protected next(): void {
    if (this.step === 1 && !this.competitionCode) return;
    if (this.step === 2 && this.form.invalid) return;
    if (this.step < TOTAL_STEPS) {
      this.step = (this.step + 1) as WizardStep;
    }
  }

  protected back(): void {
    if (this.step > 1) {
      this.step = (this.step - 1) as WizardStep;
    }
  }

  /** Skip config: coins stay off (default) and jump straight to review. */
  protected configureLater(): void {
    this.coinsEnabled = false;
    this.step = 4;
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
          competitionCode: this.competitionCode,
          coinsEnabled: this.coinsEnabled,
          splits: this.splits,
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
