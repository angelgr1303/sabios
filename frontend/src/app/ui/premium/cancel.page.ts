import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { TranslocoModule } from '@ngneat/transloco';

/**
 * Landing page Stripe redirects to when the user cancels the Checkout flow.
 * Mirrors `PremiumSuccessPage`'s shape so users always land somewhere
 * meaningful (rather than a 404).
 */
@Component({
  selector: 'app-premium-cancel-page',
  standalone: true,
  imports: [CommonModule, IonicModule, AppFooterComponent, SabiosHeaderComponent, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header title="" backHref="/home/leagues" [transparent]="true"></app-sabios-header>
    <ion-content [fullscreen]="true" class="ion-no-padding">
      <div class="relative min-h-full overflow-hidden bg-sabios-hero text-white px-6 pt-24 pb-12">
        <div class="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-blue-500/20 blur-[60px] pointer-events-none"></div>

        <div class="relative flex flex-col items-center text-center gap-6 mt-6">
          <div class="w-20 h-20 rounded-full bg-sabios-glass ring-1 ring-white/20
                      flex items-center justify-center text-4xl backdrop-blur-md">
            🛒
          </div>

          <div class="space-y-1">
            <p class="text-[11px] uppercase tracking-[0.25em] font-bold text-sabios-accent">
              {{ t('premium.cancel.title') }}
            </p>
            <h1 class="font-display text-3xl font-extrabold tracking-tight">
              {{ t('premium.cancel.subtitle') }}
            </h1>
            <p class="text-sm text-white/70 max-w-xs mx-auto mt-2">
              {{ t('premium.cancel.body') }}
            </p>
          </div>

          <div class="flex flex-col gap-3 w-full max-w-sm mt-3">
            <button
              type="button"
              (click)="goBack()"
              class="w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all
                     inline-flex items-center justify-center gap-2">
              <ion-icon name="arrow-back"></ion-icon>
              {{ t('premium.cancel.ctaPlans') }}
            </button>
            <button
              type="button"
              (click)="goLeagues()"
              class="w-full py-3.5 rounded-2xl bg-sabios-glass backdrop-blur-md
                     ring-1 ring-white/20 text-white font-semibold
                     hover:bg-white/15 active:scale-[0.98] transition-all">
              {{ t('premium.cancel.ctaHome') }}
            </button>
          </div>
        </div>
      </div>
      <div class="h-24"></div>
    </ion-content>
    <app-footer active="leagues"></app-footer>
    </ng-container>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class PremiumCancelPage extends BasePage implements OnInit {
  public leagueId: string | null = null;

  public ngOnInit(): void {
    this.leagueId = this.route.snapshot.queryParamMap.get('leagueId');
  }

  protected async goBack(): Promise<void> {
    if (this.leagueId) {
      await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
      return;
    }
    await this.router.navigate(['/home/leagues']);
  }

  protected async goLeagues(): Promise<void> {
    await this.router.navigate(['/home/leagues']);
  }
}
