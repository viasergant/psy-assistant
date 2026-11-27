import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { AppModeService } from '../../../../core/mode/app-mode.service';
import { SoloTherapistService } from '../../../../core/mode/solo-therapist.service';
import { TherapistManagementService } from '../../../admin/therapists/services/therapist-management.service';
import { ClientDetail } from '../../models/client.model';
import { ClientService } from '../../services/client.service';
import { CreateClientDialogComponent } from './create-client-dialog.component';

describe('CreateClientDialogComponent', () => {
  let fixture: ComponentFixture<CreateClientDialogComponent>;
  let component: CreateClientDialogComponent;
  let clientService: jasmine.SpyObj<ClientService>;
  const created = { id: 'new-id' } as ClientDetail;

  function setup(mode: 'SOLO' | 'CLINIC', soloTherapistId: string | null = null): void {
    clientService = jasmine.createSpyObj<ClientService>('ClientService', ['createClient']);
    clientService.createClient.and.returnValue(of(created));

    TestBed.configureTestingModule({
      imports: [
        CreateClientDialogComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ClientService, useValue: clientService },
        { provide: AppModeService, useValue: { mode, mode$: of(mode) } },
        { provide: SoloTherapistService, useValue: { profileId$: of(soloTherapistId) } },
        {
          provide: TherapistManagementService,
          useValue: { getTherapists: () => of({ content: [{ id: 't1', name: 'Dr T' }] }) },
        },
      ],
    });
    fixture = TestBed.createComponent(CreateClientDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('does not submit when full name and contact value are empty', async () => {
    setup('SOLO');

    await component.submit();

    expect(clientService.createClient).not.toHaveBeenCalled();
  });

  it('SOLO: sends the single therapist and emits created', async () => {
    setup('SOLO', 'solo-therapist');
    const emitted: ClientDetail[] = [];
    component.created.subscribe(c => emitted.push(c));
    component.form.patchValue({ fullName: ' Jane Doe ' });
    component.contactMethods.at(0).patchValue({ value: 'jane@example.com' });

    await component.submit();

    expect(clientService.createClient).toHaveBeenCalledWith({
      fullName: 'Jane Doe',
      contactMethods: [{ type: 'EMAIL', value: 'jane@example.com', isPrimary: true }],
      assignedTherapistId: 'solo-therapist',
    });
    expect(emitted).toEqual([created]);
  });

  it('CLINIC: sends the picked therapist and omits it when none is picked', async () => {
    setup('CLINIC');
    component.form.patchValue({ fullName: 'Jane Doe', assignedTherapistId: 't1' });
    component.contactMethods.at(0).patchValue({ value: 'jane@example.com' });

    await component.submit();
    expect(clientService.createClient.calls.mostRecent().args[0].assignedTherapistId).toBe('t1');

    component.form.patchValue({ assignedTherapistId: '' });
    await component.submit();
    expect(clientService.createClient.calls.mostRecent().args[0].assignedTherapistId).toBeUndefined();
  });
});
