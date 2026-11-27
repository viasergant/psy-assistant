import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { AuthService } from '../auth.service';

/**
 * Route matcher for pages that exist both inside the authenticated shell and as a
 * standalone public page. Matches only when nobody is signed in, so signed-in users
 * fall through to the shell child route and keep the navigation sidebar.
 */
export const anonymousMatch: CanMatchFn = () => !inject(AuthService).isAuthenticated();
