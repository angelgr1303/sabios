import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { AuthStore } from '@domain/store/auth/auth.store';

/**
 * Builds versioned API URLs based on the current user's role.
 *
 * Pattern: `{apiBase}/api/{version}{role-prefix}/{route-name}?{params}`
 *
 * Role prefixes:
 *  - paths starting with `/auth/`            → no prefix
 *  - paths starting with `/admin/`           → `/admin` (honored even for
 *                                              non-admins; backend rejects)
 *  - paths starting with `/user/`            → `/user`  (explicit opt-out
 *                                              of role-based routing — used
 *                                              so admins can hit user APIs)
 *  - paths starting with `/public/`          → `/public`
 *  - authenticated caller (any role)         → `/user`
 *  - unauthenticated                         → `/public`
 *
 * Admins do NOT default to `/admin` because most domain operations
 * (create league, join league, etc.) only exist under `/user`. Admin
 * dashboards explicitly use `/admin/...` paths via `AdminApi`.
 *
 * Examples:
 *  - `'/leagues'`         (ROLE_USER)    → `{base}/api/v1/user/leagues`
 *  - `'/leagues'`         (ROLE_ADMIN)   → `{base}/api/v1/user/leagues`
 *  - `'/admin/leagues'`   (ROLE_ADMIN)   → `{base}/api/v1/admin/leagues`
 *  - `'/auth/login'`                     → `{base}/api/v1/auth/login`
 *  - `'/tournament'`      (no user)      → `{base}/api/v1/public/tournament`
 */
@Injectable({ providedIn: 'root' })
export class RouteGenerator {
  private readonly authStore = inject(AuthStore);

  public static host(): string {
    // `apiBase` is the spec key; `apiHost` is the legacy key. Prefer the spec.
    const env = environment as Record<string, unknown>;
    return (env['apiBase'] as string | undefined) ?? (env['apiHost'] as string);
  }

  public generate(
    routeName: string,
    params?: Record<string, unknown>,
    version = 'v1',
    user?: SessionUser | null,
  ): string {
    const cleaned = this.normalize(routeName);

    // Explicit-prefix routes win over role-based defaults: AdminApi uses
    // `/admin/...` and user-facing services may use `/user/...` to opt
    // out of role-based routing.
    const explicit = this.explicitPrefix(cleaned);
    const prefix = explicit !== null ? explicit : this.defaultPrefix(cleaned, user);
    const path = explicit !== null ? cleaned.substring(explicit.length) : cleaned;

    const base = `${RouteGenerator.host()}/api/${version}${prefix}${path}`;
    const query = this.toQuery(params);
    return query ? `${base}?${query}` : base;
  }

  /** Returns the explicit role-prefix embedded in the path, or null. */
  private explicitPrefix(routeName: string): string | null {
    if (routeName.startsWith('/admin/')) return '/admin';
    if (routeName.startsWith('/user/')) return '/user';
    if (routeName.startsWith('/public/')) return '/public';
    return null;
  }

  /** Default role-prefix used when the path doesn't carry one. */
  private defaultPrefix(routeName: string, user?: SessionUser | null): string {
    if (routeName.startsWith('/auth/')) return '';
    return this.isAuthenticated(user) ? '/user' : '/public';
  }

  private isAuthenticated(user?: SessionUser | null): boolean {
    if (user) return !!user.roles?.length;
    return this.authStore.getCurrentRole() !== null;
  }

  private normalize(routeName: string): string {
    return routeName.startsWith('/') ? routeName : `/${routeName}`;
  }

  private toQuery(params?: Record<string, unknown>): string {
    if (!params) return '';
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== null && v !== undefined) search.set(k, String(v));
    });
    return search.toString();
  }
}
