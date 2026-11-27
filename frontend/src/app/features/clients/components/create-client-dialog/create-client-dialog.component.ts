import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, OnInit, Output, inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { firstValueFrom } from 'rxjs';
import { AppIfModeDirective } from '../../../../core/mode/app-if-mode.directive';
import { AppModeService, isSingleTherapistMode } from '../../../../core/mode/app-mode.service';
import { SoloTherapistService } from '../../../../core/mode/solo-therapist.service';
import {
  TherapistManagementService,
} from '../../../admin/therapists/services/therapist-management.service';
import { ClientDetail, CreateClientPayload } from '../../models/client.model';
import { ClientService } from '../../services/client.service';

/**
 * Modal dialog for creating a client directly, bypassing the lead stage.
 *
 * Emits `created` with the new client on success, or `cancelled` when dismissed.
 * In CLINIC mode the user may pick a therapist; in SOLO/SAAS the single
 * therapist of the organization is assigned automatically.
 */
@Component({
  selector: 'app-create-client-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslocoPipe, Select, AppIfModeDirective],
  template: `
    <div class="dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="create-client-title">
      <div class="dialog">
        <div class="dialog-header">
          <h2 id="create-client-title">{{ 'clients.create.title' | transloco }}</h2>
          <button type="button" class="dialog-close" (click)="cancel()"
                  [attr.aria-label]="'common.actions.close' | transloco">&#x2715;</button>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="dialog-content">
            <div class="field" [class.has-error]="isInvalid('fullName')">
              <label for="fullName">
                {{ 'clients.create.fullName' | transloco }} <span class="required">*</span>
              </label>
              <input id="fullName" type="text" formControlName="fullName" aria-required="true" />
              <span *ngIf="isInvalid('fullName')" class="field-error-msg" role="alert">
                {{ 'clients.create.fullNameRequired' | transloco }}
              </span>
            </div>

            <div class="field" formArrayName="contactMethods">
              <label>{{ 'clients.create.contactMethods' | transloco }} <span class="required">*</span></label>
              <div *ngIf="contactMethods.length === 0 && submitted" class="field-error-msg" role="alert">
                {{ 'clients.create.contactRequired' | transloco }}
              </div>

              <div *ngFor="let cm of contactMethods.controls; let i = index"
                   [formGroupName]="i" class="contact-row">
                <p-select formControlName="type" [options]="contactTypeOptions"
                          optionLabel="label" optionValue="value" appendTo="body"
                          [attr.aria-label]="'leads.create.contactTypeAriaLabel' | transloco" />
                <div class="field">
                  <input type="text" formControlName="value"
                         [attr.aria-label]="('clients.create.contactValue' | transloco) + ' ' + (i + 1)"
                         [placeholder]="'clients.create.contactValuePlaceholder' | transloco" />
                </div>
                <div class="field field-checkbox">
                  <input type="checkbox" formControlName="isPrimary" [id]="'primary-' + i" />
                  <label [for]="'primary-' + i">{{ 'clients.create.primary' | transloco }}</label>
                </div>
                <button type="button" class="btn-icon" (click)="removeContactMethod(i)"
                        [attr.aria-label]="('clients.create.removeContact' | transloco) + ' ' + (i + 1)">
                  &#x2715;
                </button>
              </div>

              <div>
                <button type="button" class="btn-secondary btn-sm" (click)="addContactMethod()">
                  {{ 'clients.create.addContact' | transloco }}
                </button>
              </div>
            </div>

            <div class="field" *appIfMode="'CLINIC'">
              <label for="therapist">{{ 'clients.create.therapist' | transloco }}</label>
              <p-select inputId="therapist" formControlName="assignedTherapistId"
                        [options]="therapistOptions" optionLabel="label" optionValue="value"
                        styleClass="w-full" />
            </div>

            <div class="field">
              <label for="notes">{{ 'clients.create.notes' | transloco }}</label>
              <textarea id="notes" formControlName="notes" rows="3"></textarea>
            </div>

            <div *ngIf="serverError" class="field-error-msg" role="alert">{{ serverError }}</div>
          </div>

          <div class="dialog-actions">
            <button type="button" class="btn-secondary" (click)="cancel()" [disabled]="saving">
              {{ 'common.actions.cancel' | transloco }}
            </button>
            <button type="submit" class="btn-primary" [disabled]="saving">
              {{ (saving ? 'clients.create.saving' : 'clients.create.submit') | transloco }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .contact-row {
      display: grid;
      grid-template-columns: 11rem minmax(0, 1fr) auto auto;
      align-items: center;
      gap: var(--spacing-sm);
      margin-bottom: var(--spacing-sm);
    }
    .contact-row .field { margin-bottom: 0; }
    .contact-row .field-checkbox label { white-space: nowrap; font-weight: 400; }
    @media (max-width: 520px) {
      .contact-row { grid-template-columns: 1fr auto; }
    }
  `],
})
export class CreateClientDialogComponent implements OnInit {
  @Output() created = new EventEmitter<ClientDetail>();
  @Output() cancelled = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  private readonly clientService = inject(ClientService);
  private readonly transloco = inject(TranslocoService);
  private readonly appModeService = inject(AppModeService);
  private readonly soloTherapistService = inject(SoloTherapistService);
  private readonly therapistService = inject(TherapistManagementService);

  form!: FormGroup;
  saving = false;
  submitted = false;
  serverError: string | null = null;
  therapistOptions: { label: string; value: string }[] = [];

  get contactTypeOptions(): { label: string; value: string }[] {
    return [
      { label: this.transloco.translate('leads.create.contactTypeEmail'), value: 'EMAIL' },
      { label: this.transloco.translate('leads.create.contactTypePhone'), value: 'PHONE' },
      { label: this.transloco.translate('leads.create.contactTypeMessenger'), value: 'MESSENGER' },
    ];
  }

  get contactMethods(): FormArray {
    return this.form.get('contactMethods') as FormArray;
  }

  ngOnInit(): void {
    this.form = this.fb.group({
      fullName: ['', [Validators.required, Validators.maxLength(255)]],
      contactMethods: this.fb.array([this.newContactGroup(true)]),
      assignedTherapistId: [''],
      notes: [''],
    });

    if (this.appModeService.mode === 'CLINIC') {
      this.therapistService.getTherapists(0, 100, undefined, true).subscribe({
        next: page => {
          this.therapistOptions = [
            { label: this.transloco.translate('clients.create.therapistNone'), value: '' },
            ...page.content.map(t => ({ label: t.name, value: t.id })),
          ];
        },
        error: () => { this.therapistOptions = []; },
      });
    }
  }

  addContactMethod(): void {
    this.contactMethods.push(this.newContactGroup(false));
  }

  removeContactMethod(index: number): void {
    this.contactMethods.removeAt(index);
  }

  isInvalid(field: string): boolean {
    const ctrl = this.form.get(field);
    return !!ctrl && ctrl.invalid && (ctrl.dirty || ctrl.touched || this.submitted);
  }

  async submit(): Promise<void> {
    this.submitted = true;
    this.form.markAllAsTouched();
    if (this.form.invalid || this.contactMethods.length === 0) return;

    this.saving = true;
    this.serverError = null;

    const raw = this.form.value;
    const therapistId = await this.resolveTherapistId(raw.assignedTherapistId as string);
    const payload: CreateClientPayload = {
      fullName: (raw.fullName as string).trim(),
      contactMethods: raw.contactMethods,
      ...(raw.notes ? { notes: raw.notes as string } : {}),
      ...(therapistId ? { assignedTherapistId: therapistId } : {}),
    };

    this.clientService.createClient(payload).subscribe({
      next: client => {
        this.saving = false;
        this.created.emit(client);
      },
      error: (err: HttpErrorResponse) => {
        this.saving = false;
        this.serverError = this.transloco.translate(
          err.status === 400 ? 'clients.create.errorValidation'
            : err.status === 422 ? 'clients.create.errorTherapist'
            : 'clients.create.errorGeneric');
      },
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }

  private newContactGroup(isPrimary: boolean): FormGroup {
    return this.fb.group({
      type: ['EMAIL'],
      value: ['', [Validators.required, Validators.maxLength(255)]],
      isPrimary: [isPrimary],
    });
  }

  /** CLINIC: the picked therapist. SOLO/SAAS: the organization's single therapist. */
  private async resolveTherapistId(picked: string): Promise<string | null> {
    if (isSingleTherapistMode(this.appModeService.mode)) {
      return firstValueFrom(this.soloTherapistService.profileId$);
    }
    return picked || null;
  }
}
