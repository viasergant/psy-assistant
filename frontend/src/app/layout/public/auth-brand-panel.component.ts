import { Component } from '@angular/core';

/** Dark brand panel shown on the left of the login page and of public pages (e.g. contacts). */
@Component({
  selector: 'app-auth-brand-panel',
  standalone: true,
  template: `
    <aside class="login-brand">
      <div class="brand-content">
        <div class="brand-mark">PSY</div>
        <h2>PSY Assistant</h2>
        <p>Practice management for<br>psychology professionals</p>
      </div>
    </aside>
  `,
  styles: [`
    :host { display: flex; flex: 0 0 400px; }
    .login-brand {
      flex: 1;
      background: #141E2B;
      background-image:
        radial-gradient(ellipse at 22% 78%, rgba(14,165,160,.20) 0%, transparent 52%),
        radial-gradient(ellipse at 78% 18%, rgba(14,165,160,.09) 0%, transparent 48%);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 3rem 2.5rem;
    }
    .brand-content { text-align: center; max-width: 260px; }
    .brand-mark {
      font-size: 2.75rem;
      font-weight: 800;
      letter-spacing: -0.04em;
      color: #0EA5A0;
      line-height: 1;
      margin-bottom: 1.5rem;
    }
    .brand-content h2 {
      margin: 0 0 0.875rem;
      font-size: 1.5rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: #F1F5F9;
    }
    .brand-content p { margin: 0; font-size: 0.9375rem; color: #64748B; line-height: 1.65; }
    @media (max-width: 680px) { :host { display: none; } }
  `]
})
export class AuthBrandPanelComponent {}
