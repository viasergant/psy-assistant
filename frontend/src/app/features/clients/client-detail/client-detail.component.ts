import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import {
  ClientDetail,
  UpdateClientProfilePayload,
  UpdateClientTagsPayload,
} from '../models/client.model';
import { ClientService } from '../services/client.service';
import { ClientTimelineComponent } from '../components/timeline/client-timeline.component';
import { AuthService } from '../../../core/auth/auth.service';
import { getCurrentTherapistProfileId, getCurrentUserRole } from '../../schedule/guards/schedule.guard';
import { AppointmentBookingDialogComponent } from '../../schedule/components/appointment-booking-dialog/appointment-booking-dialog.component';
import { TherapistManagementService } from '../../admin/therapists/services/therapist-management.service';
import { TherapistProfile } from '../../admin/therapists/models/therapist.model';
import { jwtDecode } from 'jwt-decode';
import { CarePlanListComponent } from '../care-plans/care-plan-list/care-plan-list.component';
import { ClientPackagesComponent } from '../components/client-packages/client-packages.component';
import { ClientTelegramComponent } from '../components/client-telegram/client-telegram.component';
import { RiskFlagsPanelComponent } from '../components/risk-flags/risk-flags-panel/risk-flags-panel.component';
import { AppModeService, isSingleTherapistMode } from '../../../core/mode/app-mode.service';
import { SoloTherapistService } from '../../../core/mode/solo-therapist.service';

/**
 * Client profile page for PA-23 slice-one read and update flow.
 */
@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule, FormsModule, TranslocoModule, ClientTimelineComponent, AppointmentBookingDialogComponent, CarePlanListComponent, ClientPackagesComponent, ClientTelegramComponent, RiskFlagsPanelComponent, Select, Tabs, TabList, Tab, TabPanels, TabPanel],
  template: `
    <div class="page">
      <a class="back-link" routerLink="/clients">&larr; {{ 'clients.detail.backToClients' | transloco }}</a>

      <div *ngIf="loading" class="state-msg" aria-live="polite">Loading client…</div>

      <div *ngIf="loadError" class="alert-error" role="alert">{{ loadError }}</div>

      <div *ngIf="client && !loading">
        <header class="page-header">
          <div>
            <h1>{{ client.fullName }}</h1>
            <p class="sub">{{ client.clientCode || client.id }}</p>
          </div>
          <div class="header-badges">
            <span class="badge-client">{{ 'clients.detail.badge' | transloco }}</span>
            <span *ngIf="client.isAtRisk" class="badge-at-risk" [title]="'clients.atRisk.tooltip' | transloco">
              {{ 'clients.atRisk.badge' | transloco }}
            </span>
          </div>
          <label class="advanced-toggle field-checkbox">
            <input type="checkbox" [checked]="advancedMode" (change)="onAdvancedModeChange($event)" />
            {{ 'clients.detail.advancedMode' | transloco }}
          </label>
        </header>

        <div class="toolbar">
          <div *ngIf="!editing" class="edit-actions">
            <ng-container *ngIf="needsTherapistPicker">
              <p-select
                [(ngModel)]="selectedAdminTherapistId"
                [options]="therapistPickerOptions"
                optionLabel="label"
                optionValue="value"
                [attr.aria-label]="'clients.detail.selectTherapist' | transloco"
                styleClass="w-full"
              />
            </ng-container>
            <button *ngIf="canBook"
                    type="button"
                    class="btn-secondary"
                    (click)="openBookingDialog()">
              {{ 'clients.detail.bookAppointment' | transloco }}
            </button>
            <button *ngIf="client.canEditProfile"
                    type="button"
                    class="btn-primary"
                    (click)="startEdit()">
              {{ 'clients.detail.editProfile' | transloco }}
            </button>
          </div>

          <div *ngIf="editing" class="edit-actions">
            <button type="button" class="btn-secondary" (click)="cancelEdit()">{{ 'clients.detail.cancel' | transloco }}</button>
            <button type="button" class="btn-primary" [disabled]="saving || profileForm.invalid"
                    (click)="save()">
              {{ saving ? ('clients.detail.saving' | transloco) : ('clients.detail.saveChanges' | transloco) }}
            </button>
          </div>
        </div>

        <div *ngIf="saveError" class="alert-error" role="alert">{{ saveError }}</div>

        <div class="section">
          <app-risk-flags-panel
            [clientId]="client.id"
            [canManage]="hasPermission('MANAGE_RISK_FLAGS')"
            [canReadNotes]="hasPermission('READ_RISK_FLAG_NOTES')">
          </app-risk-flags-panel>
        </div>

        <p-tabs [(value)]="activeTab">
          <p-tablist>
            <p-tab value="contact">{{ 'clients.detail.tabs.contact' | transloco }}</p-tab>
            <p-tab value="tags">{{ 'clients.detail.tabs.tags' | transloco }}</p-tab>
            <p-tab value="activity">{{ 'clients.detail.tabs.activity' | transloco }}</p-tab>
            <p-tab value="telegram">{{ 'clients.detail.tabs.telegram' | transloco }}</p-tab>
          </p-tablist>
          <p-tabpanels>
            <p-tabpanel value="contact">
              <form [formGroup]="profileForm" class="profile-form">
                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.basicInfo' | transloco }}</h2>

                  <div class="grid two">
                    <div class="field">
                      <label>{{ 'clients.detail.fields.fullName' | transloco }}</label>
                      <input type="text" formControlName="fullName" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'preferredName\')">
                      <label>{{ 'clients.detail.fields.preferredName' | transloco }}</label>
                      <input type="text" formControlName="preferredName" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.dateOfBirth' | transloco }}</label>
                      <input type="date" formControlName="dateOfBirth" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'pronouns\')">
                      <label>{{ 'clients.detail.fields.pronouns' | transloco }}</label>
                      <input type="text" formControlName="pronouns" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.gender' | transloco }}</label>
                      <input type="text" formControlName="sexOrGender" [readonly]="!editing" />
                    </div>
                  </div>
                </section>

                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.contactDetails' | transloco }}</h2>

                  <div class="grid two">
                    <div class="field">
                      <label>{{ 'clients.detail.fields.email' | transloco }}</label>
                      <input type="email" formControlName="email" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.phone' | transloco }}</label>
                      <input type="text" formControlName="phone" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'secondaryPhone\')">
                      <label>{{ 'clients.detail.fields.secondaryPhone' | transloco }}</label>
                      <input type="text" formControlName="secondaryPhone" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'addressLine1\')">
                      <label>{{ 'clients.detail.fields.addressLine1' | transloco }}</label>
                      <input type="text" formControlName="addressLine1" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'addressLine2\')">
                      <label>{{ 'clients.detail.fields.addressLine2' | transloco }}</label>
                      <input type="text" formControlName="addressLine2" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'city\')">
                      <label>{{ 'clients.detail.fields.city' | transloco }}</label>
                      <input type="text" formControlName="city" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'region\')">
                      <label>{{ 'clients.detail.fields.region' | transloco }}</label>
                      <input type="text" formControlName="region" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'postalCode\')">
                      <label>{{ 'clients.detail.fields.postalCode' | transloco }}</label>
                      <input type="text" formControlName="postalCode" [readonly]="!editing" />
                    </div>

                    <div class="field" *ngIf="showField(\'country\')">
                      <label>{{ 'clients.detail.fields.country' | transloco }}</label>
                      <input type="text" formControlName="country" [readonly]="!editing" />
                    </div>
                  </div>
                </section>

                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.referral' | transloco }}</h2>

                  <div class="grid two">
                    <div class="field">
                      <label>{{ 'clients.detail.fields.referralSource' | transloco }}</label>
                      <input type="text" formControlName="referralSource" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.referralContact' | transloco }}</label>
                      <input type="text" formControlName="referralContactName" [readonly]="!editing" />
                    </div>
                  </div>

                  <div class="field">
                    <label>{{ 'clients.detail.fields.referralNotes' | transloco }}</label>
                    <textarea rows="3" formControlName="referralNotes" [readonly]="!editing"></textarea>
                  </div>
                </section>

                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.emergencyContact' | transloco }}</h2>

                  <div class="grid two">
                    <div class="field">
                      <label>{{ 'clients.detail.fields.emergencyName' | transloco }}</label>
                      <input type="text" formControlName="emergencyContactName" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.emergencyRelationship' | transloco }}</label>
                      <input type="text" formControlName="emergencyContactRelationship" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.emergencyPhone' | transloco }}</label>
                      <input type="text" formControlName="emergencyContactPhone" [readonly]="!editing" />
                    </div>

                    <div class="field">
                      <label>{{ 'clients.detail.fields.emergencyEmail' | transloco }}</label>
                      <input type="email" formControlName="emergencyContactEmail" [readonly]="!editing" />
                    </div>
                  </div>
                </section>

                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.commPrefs' | transloco }}</h2>

                  <div class="grid two">
                    <div class="field">
                      <label>{{ 'clients.detail.fields.preferredMethod' | transloco }}</label>
                      <input type="text" formControlName="preferredCommunicationMethod"
                             [readonly]="!editing" />
                    </div>

                    <label class="toggle">
                      <input type="checkbox" formControlName="allowPhone" [disabled]="!editing" />
                      <span>{{ 'clients.detail.fields.allowPhone' | transloco }}</span>
                    </label>

                    <label class="toggle">
                      <input type="checkbox" formControlName="allowSms" [disabled]="!editing" />
                      <span>{{ 'clients.detail.fields.allowSms' | transloco }}</span>
                    </label>

                    <label class="toggle">
                      <input type="checkbox" formControlName="allowEmail" [disabled]="!editing" />
                      <span>{{ 'clients.detail.fields.allowEmail' | transloco }}</span>
                    </label>

                    <label class="toggle">
                      <input type="checkbox" formControlName="allowVoicemail" [disabled]="!editing" />
                      <span>{{ 'clients.detail.fields.allowVoicemail' | transloco }}</span>
                    </label>
                  </div>
                </section>

                <section class="section" *ngIf="showPhoto()">
                  <h2 class="section-title">{{ 'clients.detail.sections.photo' | transloco }}</h2>
                  <div class="photo-block">
                    <img *ngIf="photoSrc"
                         class="profile-photo"
                      [src]="photoSrc"
                         [alt]="client.fullName + ' photo'" />
                    <div *ngIf="!client.photoUrl || !photoSrc" class="photo-placeholder">{{ 'clients.detail.photo.noPhoto' | transloco }}</div>
                  </div>

                  <div *ngIf="client.canUploadPhoto" class="photo-controls">
                    <input
                      #photoInput
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      (change)="onPhotoSelected($event)"
                    />
                    <button
                      type="button"
                      class="btn-primary"
                      [disabled]="photoUploading"
                      (click)="photoInput.click()">
                      {{ photoUploading ? ('clients.detail.photo.uploading' | transloco) : ('clients.detail.photo.upload' | transloco) }}
                    </button>
                  </div>

                  <div *ngIf="photoError" class="alert-error" role="alert">{{ photoError }}</div>
                </section>
              </form>
              <div class="section" *ngIf="client.sourceLeadId">
                <h2 class="section-title">{{ 'clients.detail.sections.referralLink' | transloco }}</h2>
                <a [routerLink]="['/leads']" class="link">{{ 'clients.detail.viewSourceLeadHistory' | transloco }}</a>
              </div>
            </p-tabpanel>

            <p-tabpanel value="tags">
                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.tags' | transloco }}</h2>
                  <div class="tags-wrap">
                    <span *ngFor="let tag of client.tags" class="tag-pill">
                      {{ tag }}
                      <button *ngIf="client.canEditTags"
                              type="button"
                              class="tag-remove"
                              (click)="removeTag(tag)">
                        ×
                      </button>
                    </span>
                  </div>

                  <div *ngIf="client.canEditTags" class="tag-editor">
                    <input
                      type="text"
                      [value]="tagInput"
                      (input)="tagInput = $any($event.target).value"
                      (keydown.enter)="addTag($event)"
                      [placeholder]="'clients.detail.tags.addTagPlaceholder' | transloco"
                    />
                    <button type="button" class="btn-primary" [disabled]="tagsSaving" (click)="saveTags()">
                      {{ tagsSaving ? ('clients.detail.tags.savingTags' | transloco) : ('clients.detail.tags.saveTags' | transloco) }}
                    </button>
                  </div>

                  <div *ngIf="client.canEditTags && filteredTagHints.length" class="tag-hints">
                    <span class="hint-label">{{ 'clients.detail.tags.suggestions' | transloco }}</span>
                    <button
                      *ngFor="let hint of filteredTagHints"
                      type="button"
                      class="hint-chip"
                      (click)="applyTagHint(hint)">
                      {{ hint }}
                    </button>
                  </div>

                  <div *ngIf="tagsError" class="alert-error" role="alert">{{ tagsError }}</div>
                  <p *ngIf="!client.tags.length" class="muted">{{ 'clients.detail.tags.noTags' | transloco }}</p>
                </section>
            </p-tabpanel>

            <p-tabpanel value="activity">
              <div [formGroup]="profileForm" class="profile-form">
                <section class="section">
                  <h2 class="section-title">{{ 'clients.detail.sections.notes' | transloco }}</h2>
                  <div class="field">
                    <label>{{ 'clients.detail.fields.notes' | transloco }}</label>
                    <textarea rows="4" formControlName="notes" [readonly]="!editing"></textarea>
                  </div>
                </section>
              </div>
              <div class="section" *ngIf="client.notes">
                <h2 class="section-title">{{ 'clients.detail.sections.preConversionHistory' | transloco }}</h2>
                <div class="notes-block">{{ client.notes }}</div>
              </div>
              <div class="section">
                <app-client-timeline [clientId]="client.id" />
              </div>
              <div class="section">
                <app-care-plan-list [clientId]="client.id" />
              </div>
              <app-client-packages [clientId]="client.id" />
            </p-tabpanel>

            <p-tabpanel value="telegram">
              <app-client-telegram [clientId]="client.id" />
            </p-tabpanel>
          </p-tabpanels>
        </p-tabs>
      </div>
    </div>

    <app-appointment-booking-dialog
      *ngIf="showBookingDialog && effectiveTherapistId"
      [therapistProfileId]="effectiveTherapistId!"
      [clients]="bookingClientList"
      [preselectedClientId]="client!.id"
      (submitted)="onBookingSubmitted()"
      (cancelled)="onBookingCancelled()"
    />
  `,
  styles: [`
    .page { padding: var(--spacing-xl); max-width: 980px; margin: 0 auto; }
    .sub { margin: .35rem 0 0; color: var(--color-text-secondary); font-size: .85rem; }
    .back-link {
      display: inline-block; margin-bottom: var(--spacing-lg);
      color: var(--color-accent); text-decoration: none; font-size: .9375rem;
    }
    .back-link:hover { text-decoration: underline; }
    .page-header {
      display: flex; align-items: center; gap: var(--spacing-md); margin-bottom: var(--spacing-lg);
    }
    h1 { margin: 0; font-size: 1.5rem; }
    .header-badges { display: flex; gap: var(--spacing-sm); align-items: center; }
    .advanced-toggle {
      margin-left: auto; font-size: .9rem; cursor: pointer;
      color: var(--color-text-secondary);
    }
    .advanced-toggle input { margin-right: var(--spacing-sm); }
    .badge-client {
      padding: .2rem .7rem; background: #F0FDF4;
      border-radius: 999px; font-size: .8rem; font-weight: 600; color: #166534;
    }
    .badge-at-risk {
      padding: .2rem .7rem; background: var(--color-error-bg);
      border-radius: 999px; font-size: .8rem; font-weight: 600; color: #991B1B;
      cursor: default;
    }
    .section { margin-bottom: var(--spacing-xl); }
    .profile-form { display: block; }
    .grid.two {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 0 var(--spacing-md);
    }
    .toggle { display: inline-flex; align-items: center; gap: var(--spacing-sm); color: var(--color-text-primary); }
    .section-title {
      font-size: 1rem; font-weight: 600; color: var(--color-text-primary);
      border-bottom: 1.5px solid var(--color-border); padding-bottom: var(--spacing-sm);
      margin-bottom: var(--spacing-md);
    }
    .toolbar {
      display: flex; justify-content: flex-end; margin-bottom: var(--spacing-md);
    }
    .edit-actions { display: inline-flex; gap: var(--spacing-sm); align-items: center; }
    .link { color: var(--color-accent); text-decoration: underline; }
    .muted { color: var(--color-text-secondary); margin: 0; }
    .tags-wrap { display: flex; gap: var(--spacing-sm); flex-wrap: wrap; margin-bottom: .75rem; }
    .tag-pill {
      display: inline-flex; align-items: center; gap: .4rem;
      background: #ECFEFF; color: #155E75; border: 1px solid #A5F3FC;
      border-radius: 999px; padding: .22rem .6rem; font-size: .8rem;
    }
    .tag-remove {
      border: 0; background: transparent; color: #155E75; cursor: pointer;
      font-size: 1rem; line-height: 1;
    }
    .tag-editor { display: flex; gap: var(--spacing-sm); align-items: center; margin-bottom: .75rem; }
    .tag-editor input {
      border: 1.5px solid var(--color-border); border-radius: var(--radius-md);
      padding: .5rem .65rem; font: inherit; min-width: 280px;
    }
    .tag-editor input:focus {
      outline: none; border-color: var(--color-accent);
      box-shadow: 0 0 0 4px rgba(14, 165, 160, 0.12);
    }
    .tag-hints {
      display: flex; align-items: center; flex-wrap: wrap; gap: .45rem;
      margin-bottom: .75rem;
    }
    .hint-label { color: var(--color-text-secondary); font-size: .8rem; }
    .hint-chip {
      border: 1px solid #BFDBFE; background: #EFF6FF; color: #1D4ED8;
      border-radius: 999px; padding: .2rem .55rem; font-size: .76rem;
      cursor: pointer;
    }
    .hint-chip:hover { background: #DBEAFE; }
    .photo-block { margin-bottom: .75rem; }
    .profile-photo {
      width: 120px; height: 120px; object-fit: cover;
      border-radius: 16px; border: 1px solid var(--color-border);
    }
    .photo-placeholder {
      width: 120px; height: 120px; display: grid; place-items: center;
      border: 1px dashed var(--color-border); border-radius: 16px; color: var(--color-text-secondary);
      font-size: .8rem; text-align: center; padding: .4rem;
    }
    .photo-controls { display: flex; align-items: center; gap: .6rem; }
    .photo-controls input[type="file"] { display: none; }
    .notes-block {
      background: var(--color-input-readonly-bg); border: 1px solid var(--color-border);
      border-radius: var(--radius-md); padding: var(--spacing-md); font-size: .9375rem;
      white-space: pre-wrap; color: var(--color-input-readonly-text);
    }
    .state-msg { color: var(--color-text-secondary); padding: var(--spacing-xl) 0; text-align: center; }
    .alert-error {
      padding: .75rem 1rem; background: var(--color-error-bg);
      border: 1px solid var(--color-error-border); border-radius: var(--radius-md);
      color: var(--color-error); margin-bottom: var(--spacing-md); font-size: .875rem;
    }
  `]
})
export class ClientDetailComponent implements OnInit, OnDestroy {
  private static readonly PHOTO_MAX_BYTES = 5 * 1024 * 1024;
  private static readonly TAG_HINT_STORAGE_KEY = 'clients.recent-tags';
  private static readonly ADVANCED_MODE_STORAGE_KEY = 'clientProfile.advancedMode';
  private static readonly DEFAULT_TAG_HINTS = [
    'priority',
    'follow-up',
    'anxiety',
    'depression',
    'family',
    'adolescent',
    'trauma',
    'stress',
  ];

  client: ClientDetail | null = null;
  loading = false;
  saving = false;
  editing = false;
  activeTab: string | number = 'contact';
  advancedMode = ClientDetailComponent.readAdvancedMode();
  tagInput = '';
  tagsSaving = false;
  photoUploading = false;
  photoSrc: string | null = null;
  recentTagHints: string[] = [];
  tagsError: string | null = null;
  photoError: string | null = null;
  loadError: string | null = null;
  saveError: string | null = null;
  showBookingDialog = false;
  therapistProfileId: string | null = null;
  soloTherapistProfileId: string | null = null;
  availableTherapists: TherapistProfile[] = [];
  selectedAdminTherapistId = '';
  private _userRole: string[] = [];
  private photoObjectUrl: string | null = null;

  get therapistPickerOptions(): { label: string; value: string }[] {
    return [
      { label: this.transloco.translate('clients.detail.selectTherapistPlaceholder'), value: '' },
      ...this.availableTherapists.map(t => ({ label: t.name, value: t.id })),
    ];
  }

  profileForm: FormGroup;

  constructor(
    private route: ActivatedRoute,
    private clientService: ClientService,
    private fb: FormBuilder,
    private authService: AuthService,
    private therapistManagementService: TherapistManagementService,
    private transloco: TranslocoService,
    private appModeService: AppModeService,
    private soloTherapistService: SoloTherapistService,
  ) {
    this.profileForm = this.fb.group({
      fullName: ['', [Validators.required]],
      preferredName: [''],
      dateOfBirth: [''],
      sexOrGender: [''],
      pronouns: [''],
      ownerId: [''],
      assignedTherapistId: [''],
      notes: [''],
      email: [''],
      phone: [''],
      secondaryPhone: [''],
      addressLine1: [''],
      addressLine2: [''],
      city: [''],
      region: [''],
      postalCode: [''],
      country: [''],
      referralSource: [''],
      referralContactName: [''],
      referralNotes: [''],
      preferredCommunicationMethod: [''],
      allowPhone: [false],
      allowSms: [false],
      allowEmail: [false],
      allowVoicemail: [false],
      emergencyContactName: [''],
      emergencyContactRelationship: [''],
      emergencyContactPhone: [''],
      emergencyContactEmail: ['']
    });
  }

  ngOnInit(): void {
    this.therapistProfileId = getCurrentTherapistProfileId(this.authService);
    this._userRole = getCurrentUserRole(this.authService);
    this.recentTagHints = this.loadRecentTagHints();

    if (isSingleTherapistMode(this.appModeService.mode) && !this.therapistProfileId) {
      this.soloTherapistService.profileId$.subscribe(id => {
        this.soloTherapistProfileId = id;
      });
    }

    if (this.needsTherapistPicker) {
      this.therapistManagementService.getTherapists(0, 100, undefined, true).subscribe({
        next: (page) => { this.availableTherapists = page.content; },
        error: () => { /* non-critical, picker stays empty */ }
      });
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError = 'No client ID provided.';
      return;
    }

    this.loading = true;
    this.clientService.getClient(id).subscribe({
      next: (c) => {
        this.loading = false;
        this.client = c;
        this.patchForm(c);
        this.refreshPhotoSource(c);
        if (this.needsTherapistPicker && c.lastTherapistId) {
          this.selectedAdminTherapistId = c.lastTherapistId;
        }
      },
      error: () => {
        this.loading = false;
        this.loadError = 'Failed to load client. Please try again.';
      }
    });
  }

  ngOnDestroy(): void {
    this.releasePhotoObjectUrl();
  }

  startEdit(): void {
    this.editing = true;
    this.saveError = null;
  }

  cancelEdit(): void {
    this.editing = false;
    this.saveError = null;
    if (this.client) {
      this.patchForm(this.client);
    }
  }

  get needsTherapistPicker(): boolean {
    if (isSingleTherapistMode(this.appModeService.mode)) return false;
    return !this.therapistProfileId &&
      (this._userRole.includes('SYSTEM_ADMINISTRATOR') || this._userRole.includes('RECEPTION_ADMIN_STAFF'));
  }

  get effectiveTherapistId(): string | null {
    if (this.therapistProfileId) return this.therapistProfileId;
    if (this.soloTherapistProfileId) return this.soloTherapistProfileId;
    if (this.needsTherapistPicker) return this.selectedAdminTherapistId || null;
    // client.assignedTherapistId is a user id, not a therapist profile id, so it cannot be used to book.
    return null;
  }

  get canBook(): boolean {
    return !!this.effectiveTherapistId;
  }

  get bookingClientList(): Array<{id: string; name: string}> {
    if (!this.client) return [];
    return [{ id: this.client.id, name: this.client.fullName }];
  }

  openBookingDialog(): void {
    this.showBookingDialog = true;
  }

  onBookingSubmitted(): void {
    this.showBookingDialog = false;
  }

  onBookingCancelled(): void {
    this.showBookingDialog = false;
  }

  save(): void {
    if (!this.client || this.profileForm.invalid || this.saving) {
      return;
    }

    this.saving = true;
    this.saveError = null;
    const payload = this.toPayload(this.client.version);

    this.clientService.updateClient(this.client.id, payload).subscribe({
      next: (updated) => {
        this.saving = false;
        this.editing = false;
        this.client = updated;
        this.patchForm(updated);
      },
      error: (err) => {
        this.saving = false;
        if (err?.status === 409) {
          this.saveError = 'This profile was updated elsewhere. Reload and try again.';
        } else {
          this.saveError = 'Failed to save profile changes. Please try again.';
        }
      }
    });
  }

  addTag(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    if (!this.client || !this.client.canEditTags) {
      return;
    }

    const next = this.tagInput.trim();
    if (!next) {
      return;
    }

    if (!this.hasTag(next)) {
      this.client = { ...this.client, tags: [...this.client.tags, next] };
    }
    this.tagInput = '';
    this.tagsError = null;
  }

  applyTagHint(hint: string): void {
    this.tagInput = hint;
    this.addTag();
  }

  removeTag(tag: string): void {
    if (!this.client || !this.client.canEditTags) {
      return;
    }

    this.client = { ...this.client, tags: this.client.tags.filter((value) => value !== tag) };
    this.tagsError = null;
  }

  saveTags(): void {
    if (!this.client || this.tagsSaving || !this.client.canEditTags) {
      return;
    }

    this.tagsSaving = true;
    this.tagsError = null;
    const payload: UpdateClientTagsPayload = {
      version: this.client.version,
      tags: this.client.tags,
    };

    this.clientService.updateTags(this.client.id, payload).subscribe({
      next: (updated) => {
        this.tagsSaving = false;
        this.client = updated;
        this.persistRecentTagHints(updated.tags);
      },
      error: (err) => {
        this.tagsSaving = false;
        this.tagsError = err?.status === 409
          ? 'Tags were updated elsewhere. Refresh and try again.'
          : 'Failed to save tags. Please try again.';
      },
    });
  }

  get filteredTagHints(): string[] {
    if (!this.client) {
      return [];
    }

    const query = this.tagInput.trim().toLowerCase();
    const existing = new Set(this.client.tags.map((tag) => tag.toLowerCase()));
    const translatedHints = this.transloco.translate<string[]>('clients.detail.tags.defaultHints');
    const defaultHints = Array.isArray(translatedHints) ? translatedHints : ClientDetailComponent.DEFAULT_TAG_HINTS;
    const pool = [
      ...defaultHints,
      ...this.recentTagHints,
      ...this.client.tags,
    ];

    const unique: string[] = [];
    const seen = new Set<string>();
    for (const candidate of pool) {
      const value = candidate.trim();
      const key = value.toLowerCase();
      if (!value || seen.has(key) || existing.has(key)) {
        continue;
      }
      if (query && !key.includes(query)) {
        continue;
      }
      seen.add(key);
      unique.push(value);
      if (unique.length >= 8) {
        break;
      }
    }
    return unique;
  }

  /** Persists the Advanced mode choice so it applies to every client profile. */
  onAdvancedModeChange(event: Event): void {
    this.advancedMode = (event.target as HTMLInputElement).checked;
    try {
      localStorage.setItem(ClientDetailComponent.ADVANCED_MODE_STORAGE_KEY, String(this.advancedMode));
    } catch {
      // storage unavailable — keep the choice for this page view only
    }
  }

  /**
   * Whether a rarely used field is visible: always in advanced mode, otherwise only when the
   * loaded client already holds a value (so stored data is never hidden).
   */
  showField(controlName: string): boolean {
    if (this.advancedMode) {
      return true;
    }
    const value = (this.client as unknown as Record<string, unknown> | null)?.[controlName];
    return value !== null && value !== undefined && String(value).trim() !== '';
  }

  showPhoto(): boolean {
    return this.advancedMode || !!this.client?.photoUrl;
  }

  private static readAdvancedMode(): boolean {
    try {
      return localStorage.getItem(ClientDetailComponent.ADVANCED_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  onPhotoSelected(event: Event): void {
    if (!this.client || this.photoUploading || !this.client.canUploadPhoto) {
      return;
    }

    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) {
      return;
    }

    if (file.size > ClientDetailComponent.PHOTO_MAX_BYTES) {
      this.photoError = 'Photo must be 5 MB or smaller.';
      target.value = '';
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.photoError = 'Only JPEG, PNG, or WEBP images are allowed.';
      target.value = '';
      return;
    }

    this.photoUploading = true;
    this.photoError = null;

    this.clientService.uploadPhoto(this.client.id, this.client.version, file).subscribe({
      next: (updated) => {
        this.photoUploading = false;
        this.client = updated;
        this.refreshPhotoSource(updated);
        target.value = '';
      },
      error: () => {
        this.photoUploading = false;
        this.photoError = 'Failed to upload photo. Please try again.';
        target.value = '';
      },
    });
  }

  hasPermission(authority: string): boolean {
    const token = this.authService.token;
    if (!token) return false;
    try {
      const decoded = jwtDecode<{ roles: string[] }>(token);
      return (decoded.roles || []).includes(authority);
    } catch {
      return false;
    }
  }

  private patchForm(c: ClientDetail): void {
    this.profileForm.patchValue({
      fullName: c.fullName || '',
      preferredName: c.preferredName || '',
      dateOfBirth: c.dateOfBirth || '',
      sexOrGender: c.sexOrGender || '',
      pronouns: c.pronouns || '',
      ownerId: c.ownerId || '',
      assignedTherapistId: c.assignedTherapistId || '',
      notes: c.notes || '',
      email: c.email || '',
      phone: c.phone || '',
      secondaryPhone: c.secondaryPhone || '',
      addressLine1: c.addressLine1 || '',
      addressLine2: c.addressLine2 || '',
      city: c.city || '',
      region: c.region || '',
      postalCode: c.postalCode || '',
      country: c.country || '',
      referralSource: c.referralSource || '',
      referralContactName: c.referralContactName || '',
      referralNotes: c.referralNotes || '',
      preferredCommunicationMethod: c.preferredCommunicationMethod || '',
      allowPhone: c.allowPhone ?? false,
      allowSms: c.allowSms ?? false,
      allowEmail: c.allowEmail ?? false,
      allowVoicemail: c.allowVoicemail ?? false,
      emergencyContactName: c.emergencyContactName || '',
      emergencyContactRelationship: c.emergencyContactRelationship || '',
      emergencyContactPhone: c.emergencyContactPhone || '',
      emergencyContactEmail: c.emergencyContactEmail || ''
    }, { emitEvent: false });
  }

  private refreshPhotoSource(client: ClientDetail): void {
    this.releasePhotoObjectUrl();
    this.photoError = null;

    if (!client.photoUrl) {
      this.photoSrc = null;
      return;
    }

    this.clientService.getPhoto(client.id).subscribe({
      next: (blob) => {
        this.photoObjectUrl = URL.createObjectURL(blob);
        this.photoSrc = this.photoObjectUrl;
      },
      error: () => {
        this.photoSrc = null;
        this.photoError = 'Failed to load photo. Please refresh and try again.';
      },
    });
  }

  private releasePhotoObjectUrl(): void {
    if (this.photoObjectUrl) {
      URL.revokeObjectURL(this.photoObjectUrl);
      this.photoObjectUrl = null;
    }
  }

  private toPayload(version: number): UpdateClientProfilePayload {
    const raw = this.profileForm.getRawValue();
    const nil = (v: string | null | undefined): string | null => {
      const trimmed = (v ?? '').trim();
      return trimmed.length ? trimmed : null;
    };

    return {
      version,
      fullName: (raw.fullName || '').trim(),
      preferredName: nil(raw.preferredName),
      dateOfBirth: nil(raw.dateOfBirth),
      sexOrGender: nil(raw.sexOrGender),
      pronouns: nil(raw.pronouns),
      ownerId: nil(raw.ownerId),
      assignedTherapistId: nil(raw.assignedTherapistId),
      notes: nil(raw.notes),
      email: nil(raw.email),
      phone: nil(raw.phone),
      secondaryPhone: nil(raw.secondaryPhone),
      addressLine1: nil(raw.addressLine1),
      addressLine2: nil(raw.addressLine2),
      city: nil(raw.city),
      region: nil(raw.region),
      postalCode: nil(raw.postalCode),
      country: nil(raw.country),
      referralSource: nil(raw.referralSource),
      referralContactName: nil(raw.referralContactName),
      referralNotes: nil(raw.referralNotes),
      preferredCommunicationMethod: nil(raw.preferredCommunicationMethod),
      allowPhone: !!raw.allowPhone,
      allowSms: !!raw.allowSms,
      allowEmail: !!raw.allowEmail,
      allowVoicemail: !!raw.allowVoicemail,
      emergencyContactName: nil(raw.emergencyContactName),
      emergencyContactRelationship: nil(raw.emergencyContactRelationship),
      emergencyContactPhone: nil(raw.emergencyContactPhone),
      emergencyContactEmail: nil(raw.emergencyContactEmail)
    };
  }

  private hasTag(candidate: string): boolean {
    if (!this.client) {
      return false;
    }
    const normalized = candidate.trim().toLowerCase();
    return this.client.tags.some((tag) => tag.trim().toLowerCase() === normalized);
  }

  private loadRecentTagHints(): string[] {
    try {
      const raw = localStorage.getItem(ClientDetailComponent.TAG_HINT_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.filter((value): value is string => typeof value === 'string').slice(0, 50);
    } catch {
      return [];
    }
  }

  private persistRecentTagHints(tags: string[]): void {
    const merged = [...tags, ...this.recentTagHints];
    const unique: string[] = [];
    const seen = new Set<string>();

    for (const tag of merged) {
      const value = tag.trim();
      const key = value.toLowerCase();
      if (!value || seen.has(key)) {
        continue;
      }
      seen.add(key);
      unique.push(value);
      if (unique.length >= 50) {
        break;
      }
    }

    this.recentTagHints = unique;
    try {
      localStorage.setItem(ClientDetailComponent.TAG_HINT_STORAGE_KEY, JSON.stringify(unique));
    } catch {
      // Ignore storage failures and keep in-memory hints only.
    }
  }
}
