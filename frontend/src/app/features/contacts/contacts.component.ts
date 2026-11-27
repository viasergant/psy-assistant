import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from '../../core/auth/auth.service';
import { PlatformContacts } from './contacts.model';
import { ContactsService } from './contacts.service';

/**
 * Public contacts page. Reachable by logged-in and anonymous users, so it lives
 * outside the authenticated shell.
 */
@Component({
  selector: 'app-contacts',
  standalone: true,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <main class="contacts-page">
      <a class="back-link" [routerLink]="backLink()">
        <i class="pi pi-arrow-left" aria-hidden="true"></i>
        {{ 'contacts.back' | transloco }}
      </a>

      <header class="hero">
        <h1>{{ 'contacts.title' | transloco }}</h1>
        <p class="subtitle">{{ 'contacts.subtitle' | transloco }}</p>
      </header>

      @if (loading()) {
        <p class="state">{{ 'contacts.loading' | transloco }}</p>
      } @else if (failed()) {
        <p class="state error" role="alert">{{ 'contacts.loadError' | transloco }}</p>
      } @else if (isEmpty()) {
        <p class="state">{{ 'contacts.empty' | transloco }}</p>
      } @else {
        <ul class="contact-grid">
          @if (contacts()?.phone; as phone) {
            <li>
              <a class="card" [href]="'tel:' + phoneHref(phone)">
                <span class="icon"><i class="pi pi-phone" aria-hidden="true"></i></span>
                <span class="text">
                  <span class="label">{{ 'contacts.phone' | transloco }}</span>
                  <span class="value">{{ phone }}</span>
                </span>
                <i class="pi pi-angle-right chevron" aria-hidden="true"></i>
              </a>
            </li>
          }
          @if (contacts()?.email; as email) {
            <li>
              <a class="card" [href]="'mailto:' + email">
                <span class="icon"><i class="pi pi-envelope" aria-hidden="true"></i></span>
                <span class="text">
                  <span class="label">{{ 'contacts.email' | transloco }}</span>
                  <span class="value">{{ email }}</span>
                </span>
                <i class="pi pi-angle-right chevron" aria-hidden="true"></i>
              </a>
            </li>
          }
          @for (channel of contacts()?.telegramChannels; track channel) {
            <li>
              <a class="card" [href]="telegramHref(channel)" target="_blank" rel="noopener noreferrer">
                <span class="icon"><i class="pi pi-telegram" aria-hidden="true"></i></span>
                <span class="text">
                  <span class="label">{{ 'contacts.telegram' | transloco }}</span>
                  <span class="value">{{ channel }}</span>
                </span>
                <i class="pi pi-external-link chevron" aria-hidden="true"></i>
              </a>
            </li>
          }
        </ul>
      }
    </main>
  `,
  styles: [`
    .contacts-page { max-width: 44rem; margin: 0 auto; padding: 2rem 1.25rem 3rem; }
    .back-link {
      display: inline-flex; align-items: center; gap: 0.5rem; margin-bottom: 1.5rem;
      color: var(--color-text-secondary); text-decoration: none; font-weight: 500;
      &:hover { color: var(--color-accent); }
    }
    .hero { margin-bottom: 2rem; }
    .hero h1 { margin: 0 0 0.5rem; font-size: 2.25rem; font-weight: 700; }
    .subtitle { margin: 0; color: var(--color-text-secondary); font-size: 1.0625rem; }
    .contact-grid {
      list-style: none; margin: 0; padding: 0;
      display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
    }
    .card {
      display: flex; align-items: center; gap: 1rem; height: 100%; box-sizing: border-box;
      padding: 1.125rem 1.25rem; text-decoration: none; color: inherit;
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: var(--radius-lg); box-shadow: var(--shadow-sm);
      transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
      &:hover, &:focus-visible {
        transform: translateY(-2px); box-shadow: var(--shadow-md); border-color: var(--color-accent);
      }
      &:hover .chevron { color: var(--color-accent); transform: translateX(2px); }
    }
    .icon {
      flex: none; display: grid; place-items: center; width: 2.75rem; height: 2.75rem;
      border-radius: 50%; font-size: 1.125rem;
      color: var(--color-accent); background: rgba(14, 165, 160, 0.12);
    }
    .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.125rem; }
    .label {
      font-size: 0.75rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase;
      color: var(--color-text-secondary);
    }
    .value { font-size: 1.0625rem; font-weight: 500; overflow-wrap: anywhere; }
    .chevron { color: var(--color-text-secondary); transition: all 0.15s ease; }
    .state { padding: 2rem; text-align: center; color: var(--color-text-secondary);
      background: var(--color-surface); border: 1px dashed var(--color-border); border-radius: var(--radius-lg); }
    .state.error { color: var(--color-error); }
  `]
})
export class ContactsComponent implements OnInit {
  private readonly service = inject(ContactsService);
  private readonly auth = inject(AuthService);

  readonly contacts = signal<PlatformContacts | null>(null);
  readonly loading = signal(true);
  readonly failed = signal(false);

  ngOnInit(): void {
    this.service.getContacts().subscribe({
      next: contacts => {
        this.contacts.set(contacts);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      }
    });
  }

  isEmpty(): boolean {
    const c = this.contacts();
    return !c || (!c.phone && !c.email && c.telegramChannels.length === 0);
  }

  backLink(): string {
    return this.auth.isAuthenticated() ? '/' : '/auth/login';
  }

  telegramHref(channel: string): string {
    return channel.startsWith('@') ? `https://t.me/${channel.slice(1)}` : channel;
  }

  phoneHref(phone: string): string {
    return phone.replace(/[^+\d]/g, '');
  }
}
