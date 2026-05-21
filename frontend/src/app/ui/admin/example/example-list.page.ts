import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { ExampleApi } from '@domain/service/api/example.api';
import { Example } from '@domain/model/example/example.model';
import { defer } from '@domain/function/promise.helper';

/**
 * Canonical list page.
 *
 * Pattern:
 *  - Extends `BasePage` (auto-unsubscribe, ionic wrappers, router).
 *  - Subscribes to store observable via `this.subscribe(...)`.
 *  - Uses `defer(async () => await api.fetchAll())` in `ngOnInit()` so
 *    the async fetch doesn't block component initialization.
 */
@Component({
  selector: 'app-example-list-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Examples</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="onCreate()">New</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (items.length === 0) {
        <p class="text-gray-500">No examples yet.</p>
      } @else {
        <ion-list>
          @for (item of items; track item.id) {
            <ion-item button (click)="onOpen(item)">
              <ion-label>
                <h3>{{ item.name }}</h3>
                <p>{{ item.status }} — {{ item.value }}</p>
              </ion-label>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class ExampleListPage extends BasePage implements OnInit {
  private readonly api = inject(ExampleApi);

  public items: Example[] = [];

  public ngOnInit(): void {
    this.subscribe(this.api.all$(), (items) => (this.items = items));
    defer(async () => await this.api.fetchAll());
  }

  public onCreate(): void {
    this.router.navigate(['/admin/example/new']);
  }

  public onOpen(item: Example): void {
    this.router.navigate(['/admin/example', item.id]);
  }
}
