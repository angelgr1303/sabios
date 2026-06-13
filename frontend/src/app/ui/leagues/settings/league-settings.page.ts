import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { LeagueConfigFormComponent } from '@app/ui/leagues/shared/league-config-form.component';
import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueApi } from '@domain/service/api/league.api';
import {
  League,
  CompetitionCode,
  competitionOf,
  isPro as leagueIsPro,
  isPlatinum as leagueIsPlatinum,
} from '@domain/model/league.model';

const COMPETITION_LABEL_KEY: Record<CompetitionCode, string> = {
  WC: 'leagues.settings.competitionWC',
  PD: 'leagues.create.laliga',
  CL: 'leagues.create.champions',
};

/**
 * Owner-only per-league settings page reached via the gear button in the league
 * header. Groups every league-management action: rename (General), emoji/banner/
 * motto (Personalizar — PRO+), SabiCoins config, reopen predictions (PLATINUM),
 * and delete. The competition is shown read-only because it is immutable.
 *
 * Mirrors the upgrade page for header/footer/structure. Non-owners are bounced
 * back to the league detail.
 */
@Component({
  selector: 'app-league-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    TranslocoModule,
    SabiosHeaderComponent,
    AppFooterComponent,
    LeagueConfigFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header
      [title]="t('leagues.settings.title')"
      [backHref]="leagueId ? ('/leagues/' + leagueId) : '/home/leagues'">
    </app-sabios-header>

    <ion-content class="ion-padding">
      <div style="height: calc(60px + env(safe-area-inset-top, 0px));"></div>
      <div class="max-w-md mx-auto flex flex-col gap-6 pb-32">

        <!-- General -->
        <section class="flex flex-col gap-3">
          <h2 class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">
            {{ t('leagues.settings.generalSection') }}
          </h2>

          <label class="block">
            <span class="block text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-1.5">
              {{ t('leagues.settings.nameLabel') }}
            </span>
            <input
              [(ngModel)]="nameDraft"
              maxlength="30"
              class="w-full px-4 py-3 rounded-xl bg-white ring-1 ring-slate-200
                     focus:ring-2 focus:ring-sabios-accent outline-none
                     font-semibold text-sabios-primary transition-all
                     dark:bg-slate-800 dark:ring-slate-700 dark:text-white" />
          </label>
          <button
            type="button"
            (click)="saveName()"
            [disabled]="!nameChanged()"
            class="self-start px-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                   font-bold text-sm shadow-sabios-glow active:scale-[0.98] transition-all
                   disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed">
            {{ t('leagues.settings.rename') }}
          </button>

          <!-- Competition (read-only) -->
          <div class="rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3 flex items-center justify-between
                      dark:bg-slate-800 dark:ring-slate-700">
            <div>
              <p class="text-sm font-bold text-sabios-primary dark:text-white">
                {{ t('leagues.settings.competitionLabel') }}
              </p>
              <p class="text-xs text-sabios-muted mt-0.5">{{ t('leagues.settings.competitionImmutable') }}</p>
            </div>
            <span class="text-sm font-bold text-sabios-primary dark:text-white inline-flex items-center gap-1.5">
              <ion-icon name="lock-closed" class="text-sabios-muted"></ion-icon>
              {{ t(competitionLabelKey()) }}
            </span>
          </div>
        </section>

        <!-- Personalizar -->
        <section class="flex flex-col gap-3">
          <h2 class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">
            {{ t('leagues.settings.personalizeSection') }}
          </h2>

          @if (isPro()) {
            <label class="block">
              <span class="block text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-1.5">
                {{ t('leagues.settings.mottoLabel') }}
              </span>
              <input
                [(ngModel)]="mottoDraft"
                maxlength="80"
                [placeholder]="t('leagues.settings.mottoPlaceholder')"
                class="w-full px-4 py-3 rounded-xl bg-white ring-1 ring-slate-200
                       focus:ring-2 focus:ring-sabios-accent outline-none
                       font-semibold text-sabios-primary transition-all
                       dark:bg-slate-800 dark:ring-slate-700 dark:text-white" />
            </label>
            <button
              type="button"
              (click)="saveCustomize()"
              class="self-start px-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                     font-bold text-sm shadow-sabios-glow active:scale-[0.98] transition-all">
              {{ t('leagues.settings.saveCustomize') }}
            </button>
          } @else {
            <button
              type="button"
              (click)="goUpgrade()"
              class="rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3 text-left
                     flex items-center gap-3 active:scale-[0.98] transition-all
                     dark:bg-slate-800 dark:ring-slate-700">
              <ion-icon name="lock-closed" class="text-sabios-muted text-lg"></ion-icon>
              <span class="text-sm text-sabios-muted">{{ t('leagues.settings.customizeProOnly') }}</span>
            </button>
          }
        </section>

        <!-- SabiCoins -->
        <section class="flex flex-col gap-3">
          <h2 class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">
            {{ t('leagues.settings.coinsSection') }}
          </h2>
          <app-league-config-form
            [coinsEnabled]="coinsDraft"
            (coinsEnabledChange)="onCoinsChange($event)">
          </app-league-config-form>
        </section>

        <!-- Reabrir predicciones -->
        <section class="flex flex-col gap-3">
          <h2 class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-accent">
            {{ t('leagues.settings.reopenSection') }}
          </h2>
          @if (isPlatinum()) {
            <div class="flex items-center justify-between rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3
                        dark:bg-slate-800 dark:ring-slate-700">
              <span class="text-sm font-bold text-sabios-primary dark:text-white">
                {{ t('leagues.settings.reopenGlobals') }}
              </span>
              <ion-toggle
                color="warning"
                [checked]="!!league?.globalsReopened"
                (ionChange)="onReopen('globals', $event)"
                [attr.aria-label]="t('leagues.settings.reopenGlobals')">
              </ion-toggle>
            </div>
            <div class="flex items-center justify-between rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3
                        dark:bg-slate-800 dark:ring-slate-700">
              <span class="text-sm font-bold text-sabios-primary dark:text-white">
                {{ t('leagues.settings.reopenGroups') }}
              </span>
              <ion-toggle
                color="warning"
                [checked]="!!league?.groupsReopened"
                (ionChange)="onReopen('groups', $event)"
                [attr.aria-label]="t('leagues.settings.reopenGroups')">
              </ion-toggle>
            </div>
          } @else {
            <button
              type="button"
              (click)="goUpgrade()"
              class="rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3 text-left
                     flex items-center gap-3 active:scale-[0.98] transition-all
                     dark:bg-slate-800 dark:ring-slate-700">
              <ion-icon name="lock-closed" class="text-sabios-muted text-lg"></ion-icon>
              <span class="text-sm text-sabios-muted">{{ t('leagues.settings.reopenPlatinumOnly') }}</span>
            </button>
          }
        </section>

        <!-- Eliminar -->
        <section class="flex flex-col gap-3">
          <h2 class="text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-danger">
            {{ t('leagues.settings.dangerSection') }}
          </h2>
          <p class="text-xs text-sabios-muted">{{ t('leagues.settings.deleteHint') }}</p>
          <button
            type="button"
            (click)="confirmDelete()"
            class="self-start px-4 py-2.5 rounded-xl bg-sabios-danger/10 text-sabios-danger
                   ring-1 ring-sabios-danger/30 font-bold text-sm
                   active:scale-[0.98] transition-all inline-flex items-center gap-2">
            <ion-icon name="trash-outline"></ion-icon>
            {{ t('leagues.settings.deleteLeague') }}
          </button>
        </section>
      </div>
    </ion-content>
    <app-footer active="leagues"></app-footer>
    </ng-container>
  `,
})
export class LeagueSettingsPage extends BasePage implements OnInit {
  private readonly authStore = inject(AuthStore);
  private readonly leagueApi = inject(LeagueApi);
  private readonly transloco = inject(TranslocoService);

  public leagueId: string | null = null;
  public league: League | null = null;

  public nameDraft = '';
  public mottoDraft = '';
  public coinsDraft = false;

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    if (!this.leagueId) return;
    this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => {
      this.league = l;
      this.syncDrafts(l);
      this.guardOwner();
    });
    void this.leagueApi.fetchById(this.leagueId).catch(() => undefined);
  }

  private syncDrafts(l: League | null): void {
    if (!l) return;
    this.nameDraft = l.name ?? '';
    this.mottoDraft = l.motto ?? '';
    this.coinsDraft = !!l.coinsEnabled;
    this.cdr.markForCheck();
  }

  private guardOwner(): void {
    if (this.league && !this.isOwner()) {
      void this.router.navigate(['/leagues', this.leagueId]);
    }
  }

  protected currentUserId(): string | null {
    return this.authStore.syncMe()?.id ?? null;
  }

  protected isOwner(): boolean {
    return !!this.league?.ownerUserId && this.league.ownerUserId === this.currentUserId();
  }

  protected isPro(): boolean {
    return leagueIsPro(this.league);
  }

  protected isPlatinum(): boolean {
    return leagueIsPlatinum(this.league);
  }

  protected competitionLabelKey(): string {
    return COMPETITION_LABEL_KEY[competitionOf(this.league)];
  }

  protected nameChanged(): boolean {
    const next = this.nameDraft.trim();
    return next.length >= 3 && next.length <= 30 && next !== (this.league?.name ?? '');
  }

  protected async goUpgrade(): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
  }

  protected async saveName(): Promise<void> {
    if (!this.leagueId || !this.nameChanged()) return;
    try {
      await this.loading.wrap(
        this.leagueApi.rename({ id: this.leagueId, name: this.nameDraft.trim() }),
        this.transloco.translate('common.loading'),
      );
      await this.toast.show(this.transloco.translate('leagues.settings.renameSaved'), 'success');
    } catch {
      await this.toast.show(this.transloco.translate('leagues.settings.renameError'), 'error');
    }
  }

  protected async saveCustomize(): Promise<void> {
    if (!this.leagueId) return;
    try {
      await this.loading.wrap(
        this.leagueApi.customize({
          id: this.leagueId,
          crestEmoji: this.league?.crestEmoji,
          bannerColor: this.league?.bannerColor,
          motto: this.mottoDraft.trim(),
        }),
        this.transloco.translate('common.loading'),
      );
      await this.toast.show(this.transloco.translate('leagues.settings.customizeSaved'), 'success');
    } catch {
      await this.toast.show(this.transloco.translate('leagues.settings.customizeError'), 'error');
    }
  }

  protected async onCoinsChange(value: boolean): Promise<void> {
    if (!this.leagueId) return;
    this.coinsDraft = value;
    try {
      await this.leagueApi.updateSettings({ id: this.leagueId, coinsEnabled: value });
      await this.toast.show(this.transloco.translate('leagues.settings.coinsSaved'), 'success');
    } catch {
      // Revert the optimistic toggle on failure.
      this.coinsDraft = !!this.league?.coinsEnabled;
      this.cdr.markForCheck();
      await this.toast.show(this.transloco.translate('leagues.settings.coinsError'), 'error');
    }
  }

  protected async onReopen(scope: 'globals' | 'groups', event: Event): Promise<void> {
    if (!this.leagueId) return;
    const reopened = (event as CustomEvent<{ checked: boolean }>).detail?.checked ?? false;
    try {
      await this.leagueApi.reopenPredictions(this.leagueId, scope, reopened);
      await this.toast.show(this.transloco.translate('leagues.settings.reopenSaved'), 'success');
    } catch {
      await this.toast.show(this.transloco.translate('leagues.settings.reopenError'), 'error');
    }
  }

  /**
   * Confirms via `<ion-alert>` then deletes. Mirrors the league-detail delete
   * flow (localized labels + destructive role) and routes back to the list.
   */
  protected async confirmDelete(): Promise<void> {
    if (!this.league || !this.leagueId) return;
    const id = this.leagueId;
    const name = this.league.name || 'esta liga';
    const doDelete = async (): Promise<void> => {
      try {
        await this.loading.wrap(this.leagueApi.deleteLeague(id), 'Borrando...');
        await this.toast.show(this.transloco.translate('leagues.detail.deleteToast'), 'success');
        await this.router.navigate(['/home/leagues']);
      } catch {
        await this.alert.show({
          header: this.transloco.translate('leagues.detail.deleteError'),
          message: this.transloco.translate('common.retryLater'),
          buttons: [this.transloco.translate('common.ok')],
        });
      }
    };
    await this.alert.show({
      header: this.transloco.translate('leagues.detail.deleteConfirmTitle'),
      message: `Esta acción no se puede deshacer. Se borrarán todas las predicciones y miembros de "${name}".`,
      buttons: [
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
        { text: 'Sí, borrar', role: 'destructive', handler: () => { void doDelete(); } },
      ],
    });
  }
}
