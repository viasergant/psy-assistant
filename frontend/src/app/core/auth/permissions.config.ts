import type { AppMode } from '../mode/app-mode.service';

export type AppRole = 'THERAPIST' | 'FINANCE' | 'RECEPTION_ADMIN_STAFF' | 'SYSTEM_ADMINISTRATOR' | 'SUPERVISOR';

export const ROUTE_ROLES: Readonly<Record<string, AppRole[]>> = {
  leads:    ['SYSTEM_ADMINISTRATOR', 'RECEPTION_ADMIN_STAFF'],
  clients:  ['THERAPIST', 'SYSTEM_ADMINISTRATOR', 'RECEPTION_ADMIN_STAFF'],
  schedule: ['THERAPIST', 'SYSTEM_ADMINISTRATOR', 'RECEPTION_ADMIN_STAFF'],
  sessions: ['THERAPIST', 'SYSTEM_ADMINISTRATOR'],
  billing:  ['FINANCE', 'SYSTEM_ADMINISTRATOR'],
  reports:  ['SUPERVISOR', 'FINANCE', 'SYSTEM_ADMINISTRATOR', 'THERAPIST'],
  admin:    ['SYSTEM_ADMINISTRATOR'],
  settings: ['THERAPIST', 'FINANCE', 'RECEPTION_ADMIN_STAFF', 'SYSTEM_ADMINISTRATOR', 'SUPERVISOR'],
} as const;

export type PermissionKey =
  | 'VIEW_BILLING_ACTIONS'
  | 'VIEW_SESSION_NOTES'
  | 'BOOK_APPOINTMENT'
  | 'MANAGE_USERS'
  | 'VIEW_REPORTS';

export const PERMISSIONS: Readonly<Record<PermissionKey, AppRole[]>> = {
  VIEW_BILLING_ACTIONS: ['FINANCE', 'SYSTEM_ADMINISTRATOR'],
  VIEW_SESSION_NOTES:   ['THERAPIST', 'SYSTEM_ADMINISTRATOR'],
  BOOK_APPOINTMENT:     ['THERAPIST', 'SYSTEM_ADMINISTRATOR', 'RECEPTION_ADMIN_STAFF'],
  MANAGE_USERS:         ['SYSTEM_ADMINISTRATOR'],
  VIEW_REPORTS:         ['SUPERVISOR', 'FINANCE', 'SYSTEM_ADMINISTRATOR'],
} as const;

export interface NavItem {
  labelKey: string;
  route: string;
  roles: AppRole[];
  icon?: string;
  /** When true, the item is only shown in CLINIC deployment mode. */
  clinicOnly?: boolean;
  /** Roles that see the item in SOLO/SAAS mode, overriding `roles` (e.g. no reports available to a solo therapist). */
  singleTherapistRoles?: AppRole[];
  /** Deployment modes in which the item is hidden (e.g. leads are not used in SAAS). */
  hiddenInModes?: AppMode[];
  /** When true, the item is only shown for the configured global admin account. */
  globalAdminOnly?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { labelKey: 'nav.clients',     route: '/clients',      roles: ROUTE_ROLES['clients'],  icon: 'pi-users' },
  { labelKey: 'nav.leads',       route: '/leads',        roles: ROUTE_ROLES['leads'],    icon: 'pi-user-plus',
    hiddenInModes: ['SAAS'] },
  { labelKey: 'nav.schedule',    route: '/schedule',     roles: ROUTE_ROLES['schedule'], icon: 'pi-calendar' },
  { labelKey: 'nav.sessions',    route: '/sessions',     roles: ROUTE_ROLES['sessions'], icon: 'pi-comments' },
  { labelKey: 'nav.billing',     route: '/billing',      roles: ROUTE_ROLES['billing'],  icon: 'pi-wallet' },
  { labelKey: 'nav.reports',     route: '/reports',      roles: ROUTE_ROLES['reports'],  icon: 'pi-chart-bar',
    singleTherapistRoles: ['SUPERVISOR', 'FINANCE', 'SYSTEM_ADMINISTRATOR'] },
  { labelKey: 'nav.admin',       route: '/admin',        roles: ROUTE_ROLES['admin'],    icon: 'pi-cog' },
  { labelKey: 'nav.globalAdmin', route: '/global-admin', roles: [],                      icon: 'pi-shield', globalAdminOnly: true },
  { labelKey: 'nav.settings',    route: '/settings',     roles: ROUTE_ROLES['settings'], icon: 'pi-sliders-h' },
] as const;
