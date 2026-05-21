import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Router as AngularRouter, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

import { BaseComponent } from '@app/ui/shared/base/base.component';
import { LeagueApi } from '@domain/service/api/league.api';
import { Router } from '@domain/ionic/router';
import { League, isPro as leagueIsPro } from '@domain/model/league.model';

/**
 * Thin "Anuncio" banner shown only to FREE users (zero PRO/PLATINUM
 * leagues). Acts as both an upsell and a placeholder where the real AdMob
 * banner will live once the plugin is wired up natively.
 *
 * TODO: replace with capacitor-community/admob.
 */
@Component({
  selector: 'app-ad-banner',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible) {
      <div class="ad-banner">
        <span class="ad-banner__label">Anuncio</span>
        <span class="ad-banner__text">
          Quita los anuncios con
          <strong class="ad-banner__pro">Liga PRO</strong>
        </span>
        <button
          type="button"
          (click)="goUpgrade()"
          class="ad-banner__cta">
          →
        </button>
      </div>
    }
  `,
  styles: [`
    .ad-banner {
      position: fixed;
      left: 0;
      right: 0;
      bottom: calc(72px + env(safe-area-inset-bottom));
      z-index: 40;
      height: 56px;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 14px;
      background: rgba(11, 29, 58, 0.92);
      color: #fff;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-top: 1px solid rgba(244, 201, 93, 0.25);
      box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.2);
      font-size: 12px;
    }
    .ad-banner__label {
      flex-shrink: 0;
      padding: 2px 8px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.7);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .ad-banner__text {
      flex: 1;
      min-width: 0;
    }
    .ad-banner__pro {
      color: #f4c95d;
      font-weight: 700;
    }
    .ad-banner__cta {
      flex-shrink: 0;
      width: 36px;
      height: 36px;
      border-radius: 12px;
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      font-weight: 800;
      font-size: 16px;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }
  `],
})
export class AdBannerComponent extends BaseComponent implements OnInit {
  private readonly leagueApi = inject(LeagueApi);
  private readonly router = inject(Router);
  private readonly angularRouter = inject(AngularRouter);

  public visible = false;
  private hasFreeOnly = false;
  private onUpgradeContext = false;

  public ngOnInit(): void {
    this.subscribe(this.leagueApi.all$(), (leagues: League[]) => {
      this.hasFreeOnly = leagues.length > 0 && leagues.every((l) => !leagueIsPro(l));
      this.recompute();
    });
    // Hide the banner on pages that already render their own upgrade CTA
    // (league detail, predict, upgrade page) — stacking ad + CTA was
    // tapping over the gold "Pasar a PRO" button.
    this.onUpgradeContext = this.matchesUpgradeRoute(this.angularRouter.url);
    this.subscribe(
      this.angularRouter.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)),
      (e: NavigationEnd) => {
        this.onUpgradeContext = this.matchesUpgradeRoute(e.urlAfterRedirects || e.url);
        this.recompute();
      },
    );
  }

  private recompute(): void {
    this.visible = this.hasFreeOnly && !this.onUpgradeContext;
  }

  private matchesUpgradeRoute(url: string): boolean {
    // Routes that already show their own upgrade CTA OR that should never
    // show the ad (auth flows, public landing, premium-success/cancel).
    if (/^\/leagues\/[\w-]+/.test(url)) return true;       // league detail + predict + upgrade
    if (url.startsWith('/auth/')) return true;             // login / register / forgot / reset / verify
    if (url.startsWith('/landing')) return true;           // public landing
    if (url.startsWith('/premium/')) return true;          // Stripe success / cancel
    if (url.startsWith('/admin')) return true;             // admin panel
    if (url === '/' || url === '') return true;
    return false;
  }

  protected async goUpgrade(): Promise<void> {
    // Prefer the user's first league as the upgrade context.
    const first = (await this.firstLeague()) ?? null;
    if (!first) {
      await this.router.navigate(['/home/leagues']);
      return;
    }
    await this.router.navigate(['/leagues', first.id, 'upgrade']);
  }

  private firstLeague(): Promise<League | null> {
    return new Promise((resolve) => {
      const sub = this.leagueApi.all$().subscribe((list) => {
        resolve(list[0] ?? null);
        setTimeout(() => sub.unsubscribe(), 0);
      });
    });
  }
}
