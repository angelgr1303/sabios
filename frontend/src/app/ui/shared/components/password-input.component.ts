import { ChangeDetectionStrategy, Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlContainer, FormGroupDirective, ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

/**
 * Glassmorphic password input with a show/hide "eye" toggle.
 *
 * Encapsulates the visual shell used across the auth pages so the toggle
 * stays consistent everywhere. The form control is wired by the parent via
 * {@code formControlName}; this component is purely presentational.
 *
 * <p>The {@code viewProviders} entry re-exposes the parent's
 * {@link FormGroupDirective} so that {@code formControlName} on the inner
 * {@code <ion-input>} can resolve up the DOM tree. Without it Angular throws
 * <em>"formControlName must be used with a parent formGroup directive"</em>
 * because standalone components otherwise sit in their own injector tree.</p>
 */
@Component({
  selector: 'app-password-input',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [
    { provide: ControlContainer, useExisting: FormGroupDirective },
  ],
  template: `
    <div
      class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent
             transition-all px-4 flex items-center gap-2">
      <ion-input
        [type]="visible() ? 'text' : 'password'"
        [autocomplete]="autocomplete"
        [formControlName]="controlName"
        [placeholder]="placeholder"
        class="sabios-glass-input flex-1">
      </ion-input>
      <button
        type="button"
        (click)="toggle()"
        [attr.aria-label]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        class="text-white/60 hover:text-white text-sm px-1 py-1 rounded
               focus:outline-none focus:ring-2 focus:ring-sabios-accent">
        {{ visible() ? 'Ocultar' : 'Ver' }}
      </button>
    </div>
  `,
  styles: [`
    .sabios-glass-input {
      --color: #ffffff;
      --placeholder-color: rgba(255, 255, 255, 0.4);
      --placeholder-opacity: 1;
      --padding-start: 0;
      --padding-end: 0;
      --background: transparent;
      font-size: 16px;
      font-weight: 500;
    }
  `],
})
export class PasswordInputComponent {
  @Input({ required: true }) public controlName!: string;
  @Input() public placeholder: string = '••••••••';
  @Input() public autocomplete: string = 'current-password';

  public readonly visible = signal(false);

  public toggle(): void {
    this.visible.update((v) => !v);
  }
}
