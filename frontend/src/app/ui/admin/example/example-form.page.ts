import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { ExampleApi } from '@domain/service/api/example.api';
import { FormBuilderService, greaterThanZeroValidator } from '@domain/service/form/form.builder';
import { CreateExample, emptyCreateExample } from '@domain/command/example/create-example.command';
import { UpdateExample, updateExampleFromEntity } from '@domain/command/example/update-example.command';
import { defer } from '@domain/function/promise.helper';

/**
 * Canonical form page.
 *
 * Pattern:
 *  - Form built from a command object via `FormBuilderService.build(command, validators)`.
 *  - Validators defined declaratively with dot-notation keys.
 *  - Submit dispatches the command through the API service.
 */
@Component({
  selector: 'app-example-form-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ isEdit ? 'Edit' : 'New' }} Example</ion-title>
        <ion-buttons slot="start">
          <ion-button (click)="router.goBack('/admin/example')">Back</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
        <ion-item>
          <ion-label position="stacked">Name</ion-label>
          <ion-input formControlName="name"></ion-input>
        </ion-item>
        <ion-item>
          <ion-label position="stacked">Value</ion-label>
          <ion-input type="number" formControlName="value"></ion-input>
        </ion-item>
        <ion-button expand="block" type="submit" [disabled]="form.invalid">Save</ion-button>
      </form>
    </ion-content>
  `,
})
export class ExampleFormPage extends BasePage implements OnInit {
  private readonly api = inject(ExampleApi);
  private readonly formBuilder = inject(FormBuilderService);

  public form!: FormGroup;
  public isEdit = false;
  private command!: CreateExample | UpdateExample;

  public ngOnInit(): void {
    const id = this.paramOrNull('id');
    this.isEdit = !!id;

    if (this.isEdit && id) {
      defer(async () => {
        await this.api.fetchById(id);
        const entity = this.api.syncById(id);
        if (entity) {
          this.command = updateExampleFromEntity(entity);
          this.buildForm();
        }
      });
    } else {
      this.command = emptyCreateExample();
      this.buildForm();
    }
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    const value = this.form.getRawValue();

    await this.loading.wrap(
      this.isEdit
        ? this.api.update(value as UpdateExample)
        : this.api.create(value as CreateExample),
      'Saving...',
    );

    await this.toast.show('Saved', 'success');
    await this.router.goBack('/admin/example');
  }

  private buildForm(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'name', validators: [Validators.required, Validators.maxLength(80)] },
      { key: 'value', validators: [Validators.required, greaterThanZeroValidator()] },
    ]);
  }
}
