import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthBrandPanelComponent } from './auth-brand-panel.component';

/**
 * Layout for public pages reachable without signing in: the same brand panel as the
 * login page on the left, the page content on the right.
 */
@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, TranslocoPipe, AuthBrandPanelComponent],
  template: `
    <div class="public-wrapper">
      <app-auth-brand-panel />
      <section class="public-panel">
        <a class="back-link" routerLink="/auth/login">
          <i class="pi pi-arrow-left" aria-hidden="true"></i>
          {{ 'contacts.back' | transloco }}
        </a>
        <router-outlet />
      </section>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .public-wrapper { display: flex; min-height: 100vh; }
    .public-panel {
      flex: 1; display: flex; flex-direction: column; padding: 2.5rem 2rem;
      background: #F5F4F1; overflow-y: auto;
    }
    .back-link {
      display: inline-flex; align-items: center; gap: 0.5rem; max-width: 44rem; width: 100%;
      margin: 0 auto 1rem; align-self: center; box-sizing: border-box; padding: 0 1.25rem;
      color: var(--color-text-secondary); text-decoration: none; font-weight: 500;
      &:hover { color: var(--color-accent); }
    }
    @media (max-width: 680px) { .public-panel { background: #FFFFFF; } }
  `]
})
export class PublicLayoutComponent {}
