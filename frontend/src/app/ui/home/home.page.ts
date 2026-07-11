import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { TranslocoModule } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { EmailVerificationBannerComponent } from '@app/ui/shared/components/email-verification-banner.component';
import { Localstorage } from '@domain/service/storage/localstorage';
import { consumePendingInvite } from '@domain/function/pending-invite.helper';
import { defer } from '@domain/function/promise.helper';

/**
 * Three-tab bottom shell — the home of an authenticated user.
 *   leagues  — list of my leagues
 *   matches  — global matches feed
 *   me       — profile + settings
 *
 * The tab bar is restyled so the active tab uses the gold accent and a
 * subtle lift animation, while inactive tabs stay muted for contrast.
 */
@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, IonicModule, TranslocoModule, EmailVerificationBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-email-verification-banner></app-email-verification-banner>
    <ion-tabs>
      <ion-tab-bar slot="bottom" class="sabios-tab-bar">
        <ion-tab-button tab="leagues">
          <ion-icon name="people"></ion-icon>
          <ion-label>{{ t('home.tabs.leagues') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="matches">
          <ion-icon name="football"></ion-icon>
          <ion-label>{{ t('home.tabs.matches') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="tienda">
          <ion-icon name="storefront"></ion-icon>
          <ion-label>{{ t('home.tabs.tienda') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="me">
          <ion-icon name="person"></ion-icon>
          <ion-label>{{ t('home.tabs.me') }}</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
    </ng-container>
  `,
  styles: [`
    .sabios-tab-bar {
      --background: #ffffff;
      --color: #94a3b8;
      --color-selected: #0b1d3a;
      --border: 0;
      box-shadow: 0 -8px 24px rgba(11, 29, 58, 0.10);
      /* 12px: mismo cap que la política GPU aplica a las utilidades Tailwind
         (blur cuesta cuadrático con el radio y esta barra recompone en cada
         frame de scroll). */
      backdrop-filter: blur(12px) saturate(140%);
      -webkit-backdrop-filter: blur(12px) saturate(140%);
      min-height: 72px;
      padding-top: 8px;
      padding-bottom: max(8px, env(safe-area-inset-bottom));
    }
    :host-context(.dark) .sabios-tab-bar {
      --background: #0e1e34;
      --color: #7a8aa3;
      --color-selected: #f5f7fb;
    }
    .sabios-tab-bar ion-tab-button {
      --color: #94a3b8;
      --color-selected: #0b1d3a;
      --background-focused: transparent;
      --ripple-color: transparent;
      transition: transform 200ms ease-out;
      position: relative;
    }
    /* In dark mode the inner button must inherit the bar's selected colour;
       its default --color-selected (#0b1d3a) would be black-on-dark = invisible. */
    :host-context(.dark) .sabios-tab-bar ion-tab-button {
      --color: #7a8aa3;
      --color-selected: #f5f7fb;
    }
    .sabios-tab-bar ion-tab-button ion-icon {
      font-size: 28px;
      transition: transform 200ms ease-out, color 200ms ease-out;
    }
    .sabios-tab-bar ion-tab-button ion-label {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
      margin-top: 2px;
    }
    .sabios-tab-bar ion-tab-button.tab-selected ion-icon {
      transform: translateY(-3px) scale(1.1);
    }
    .sabios-tab-bar ion-tab-button.tab-selected ion-label {
      font-weight: 700;
    }
    /* Gold dot under the active tab */
    .sabios-tab-bar ion-tab-button.tab-selected::after {
      content: '';
      position: absolute;
      bottom: 4px;
      left: 50%;
      width: 24px;
      height: 3px;
      background: var(--sb-grad-gold);
      border-radius: 9999px;
      transform: translateX(-50%);
      box-shadow: 0 0 14px rgba(244, 201, 93, 0.85);
    }
  `],
})
export class HomePage extends BasePage implements OnInit {
  private readonly storage = inject(Localstorage);

  public ngOnInit(): void {
    // Resume a pending invite: a logged-out user followed an invite link, was
    // bounced through auth, and has now landed here. Drop them on the prefilled
    // join page so they actually get into the league. consume-once happens here.
    const code = consumePendingInvite(this.storage);
    if (!code) return;
    defer(async () => {
      await this.router.navigate(['/leagues/join'], { queryParams: { code } });
    });
  }
}
