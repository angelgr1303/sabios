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
 *  - `ROLE_ADMIN`                            → `/admin`
 *  - `ROLE_USER`                             → `/user`
 *  - otherwise                               → `/public`
 *
 * Examples (assuming `ROLE_USER`):
 *  - `'/leagues/all'`  → `{base}/api/v1/user/leagues/all`
 *  - `'/auth/login'`   → `{base}/api/v1/auth/login`
 *  - `'/tournament'`   (no user) → `{base}/api/v1/public/tournament`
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
    // Routes prefixed with `/public/` are forced into the public role even
    // when the caller is authenticated. The prefix is stripped before the
    // URL is composed because `userPrefix` adds it back.
    const isExplicitPublic = this.normalize(routeName).startsWith('/public/');
    const cleaned = isExplicitPublic ? routeName.replace(/^\/?public\//, '/') : routeName;
    const role = isExplicitPublic ? null : this.roleFor(user);
    const prefix = this.userPrefix(cleaned, role);
    const base = `${RouteGenerator.host()}/api/${version}${prefix}${this.normalize(cleaned)}`;
    const query = this.toQuery(params);
    return query ? `${base}?${query}` : base;
  }

  private roleFor(user?: SessionUser | null): string | null {
    if (user) {
      if (user.roles?.includes('ROLE_ADMIN')) return 'ROLE_ADMIN';
      if (user.roles?.includes('ROLE_USER')) return 'ROLE_USER';
      return null;
    }
    // Fallback: derive from the auth store synchronously.
    return this.authStore.getCurrentRole();
  }

  private userPrefix(routeName: string, role: string | null): string {
    if (this.normalize(routeName).startsWith('/auth/')) return '';
    if (role === 'ROLE_ADMIN') return '/admin';
    if (role === 'ROLE_USER') return '/user';
    return '/public';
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
