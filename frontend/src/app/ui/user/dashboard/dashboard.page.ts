import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AuthApi } from '@domain/service/api/auth.api';
import { SessionUser } from '@domain/model/auth/session-user.model';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Dashboard</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="onLogout()">Logout</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (me) {
        <h1 class="text-2xl font-semibold">Hello, {{ me.displayName ?? me.email }}</h1>
        <p class="text-gray-500">{{ me.email }}</p>
      }
    </ion-content>
  `,
})
export class DashboardPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  public me: SessionUser | null = null;

  public ngOnInit(): void {
    this.subscribe(this.authApi.me$(), (me) => (this.me = me));
  }

  public async onLogout(): Promise<void> {
    await this.authApi.logout();
    await this.router.navigate(['/auth/login']);
  }
}
