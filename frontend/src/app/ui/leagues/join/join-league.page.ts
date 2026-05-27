import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { defaultError } from '@domain/function/bus.helper';
import { LeagueApi } from '@domain/service/api/league.api';

/**
 * Pre-fills from the `?code=...` query parameter (set by the
 * `sabios://join/{code}` deep link). Submitting calls
 * `leagueApi.join({inviteCode})` and routes back to the leagues list.
 */
@Component({
  selector: 'app-join-league-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule, SabiosHeaderComponent, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header [title]="t('leagues.join.title')" backHref="/home/leagues"></app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-padding">
      <div style="height: calc(60px + env(safe-area-inset-top, 0px));"></div>
      <div class="max-w-md mx-auto flex flex-col gap-7">
        <div class="text-center flex flex-col items-center gap-3">
          <div class="relative">
            <div class="absolute inset-0 rounded-full bg-sabios-accent/30 blur-2xl animate-glow"></div>
            <div class="relative w-24 h-24 rounded-3xl bg-sabios-gold flex items-center justify-center
                        text-5xl shadow-sabios-glow ring-4 ring-white animate-float">
              🔑
            </div>
          </div>
          <h1 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">
            {{ t('leagues.join.codeLabel') }}
          </h1>
          <p class="text-sabios-muted max-w-xs">
            {{ t('leagues.join.codeHint') }}
          </p>
        </div>

        <!-- Big mono code input -->
        <div class="relative">
          <input
            [formControl]="codeControl"
            (input)="upper()"
            maxlength="6"
            autocapitalize="characters"
            [placeholder]="t('leagues.join.codePlaceholder')"
            class="w-full py-5 px-4 rounded-2xl bg-white shadow-sabios-card
                   ring-1 ring-black/5 focus:ring-2 focus:ring-sabios-accent outline-none
                   font-mono text-4xl tracking-[0.5em] text-center
                   font-extrabold text-sabios-primary transition-all" />
          <!-- 6 underline marks -->
          <div class="absolute inset-x-0 -bottom-4 flex justify-center gap-2 px-6 pointer-events-none">
            @for (i of [0,1,2,3,4,5]; track i) {
              <span class="w-2 h-2 rounded-full"
                    [class.bg-sabios-gold]="(codeControl.value || '').length > i"
                    [class.bg-slate-200]="(codeControl.value || '').length <= i"></span>
            }
          </div>
        </div>

        <div class="mt-2 rounded-2xl bg-sabios-bg p-4 text-xs text-sabios-muted">
          <p class="font-bold text-sabios-primary mb-1">{{ t('leagues.join.tip') }}</p>
          <p>{{ t('leagues.join.tipBody') }}</p>
        </div>

        <button
          type="button"
          (click)="submit()"
          [disabled]="codeControl.invalid"
          class="w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                 font-extrabold tracking-wide shadow-sabios-glow
                 hover:brightness-105 active:scale-[0.98] transition-all
                 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed
                 inline-flex items-center justify-center gap-2">
          <ion-icon name="enter-outline" class="text-xl"></ion-icon>
          {{ t('leagues.join.submit') }}
        </button>
      </div>
    </ion-content>
    </ng-container>
  `,
})
export class JoinLeaguePage extends BasePage implements OnInit {
  private readonly leagueApi = inject(LeagueApi);
  private readonly transloco = inject(TranslocoService);

  public readonly codeControl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(6), Validators.maxLength(6), Validators.pattern(/^[A-Z0-9]{6}$/)],
  });

  public ngOnInit(): void {
    const code = this.route.snapshot.queryParamMap.get('code');
    if (code) {
      this.codeControl.setValue(code.toUpperCase().slice(0, 6));
    }
  }

  protected upper(): void {
    const v = this.codeControl.value || '';
    const cleaned = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleaned !== v) {
      this.codeControl.setValue(cleaned, { emitEvent: false });
    }
  }

  protected async submit(): Promise<void> {
    const inviteCode = this.codeControl.value;
    if (this.codeControl.invalid) return;
    try {
      await this.loading.wrap(
        this.leagueApi.join({ inviteCode }),
        'Uniéndote...',
      );
      await this.toast.show(this.transloco.translate('leagues.join.successToast'), 'success');
      await this.router.navigate(['/home/leagues']);
    } catch (err) {
      await this.alert.show({ header: this.transloco.translate('leagues.join.error'), message: defaultError(err), buttons: [this.transloco.translate('common.ok')] });
    }
  }
}
