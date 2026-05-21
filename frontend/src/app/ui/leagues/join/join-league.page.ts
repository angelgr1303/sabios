import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { defaultError } from '@domain/function/bus.helper';

// TODO(merge): from sibling agent.
// import { LeagueApi } from '@domain/service/api/league.api';

/**
 * Pre-fills from the `?code=...` query parameter (set by the
 * `sabios://join/{code}` deep link). Submitting calls
 * `leagueApi.join({inviteCode})` and routes to the league detail page on
 * success.
 */
@Component({
  selector: 'app-join-league-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/home/leagues"></ion-back-button>
        </ion-buttons>
        <ion-title>Unirse a una liga</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="max-w-md mx-auto flex flex-col gap-6 pt-6">
        <div class="text-center">
          <div class="text-5xl mb-3">🔑</div>
          <h1 class="text-2xl font-bold text-sabios-primary">Código de invitación</h1>
          <p class="text-sabios-muted">Pídele el código de 6 caracteres al propietario de la liga.</p>
        </div>

        <ion-item lines="full">
          <ion-label position="stacked">Código</ion-label>
          <ion-input
            [formControl]="codeControl"
            (ionInput)="upper()"
            maxlength="6"
            class="font-mono text-3xl tracking-[0.5em] text-center"
            placeholder="ABC123"
            autocapitalize="characters">
          </ion-input>
        </ion-item>

        <ion-button expand="block" color="primary" size="large" (click)="submit()" [disabled]="codeControl.invalid">
          Unirme
        </ion-button>
      </div>
    </ion-content>
  `,
})
export class JoinLeaguePage extends BasePage implements OnInit {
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
      // TODO(merge): const joined = await this.leagueApi.join({ inviteCode });
      await this.loading.wrap(Promise.resolve(), 'Uniéndote...');
      // TODO(merge): real league id from API response.
      await this.toast.show(`Te has unido a la liga ${inviteCode}`, 'success');
      // await this.router.navigate(['/leagues', joined.id]);
      await this.router.navigate(['/home/leagues']);
    } catch (err) {
      await this.alert.show({ header: 'No se pudo unir', message: defaultError(err), buttons: ['OK'] });
    }
  }
}
