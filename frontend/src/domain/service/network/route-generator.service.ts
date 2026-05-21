import { Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { SessionUser } from '@domain/model/auth/session-user.model';

/**
 * Builds versioned API URLs based on the current user's role.
 *
 * Pattern: `{host}/api/{version}/{role-prefix}/{route-name}?{params}`
 *
 * Role prefixes:
 *  - ROLE_USER  → `/user`
 *  - ROLE_ADMIN → `/admin`
 *  - no user + not `/auth/...` → `/public`
 */
@Injectable({ providedIn: 'root' })
export class RouteGenerator {
  public static host(): string {
    return environment.apiHost;
  }

  public generate(routeName: string, params?: Record<string, unknown>, version = 'v1', user?: SessionUser | null): string {
    const prefix = this.userPrefix(routeName, user);
    const base = `${RouteGenerator.host()}/api/${version}${prefix}${this.normalize(routeName)}`;
    const query = this.toQuery(params);
    return query ? `${base}?${query}` : base;
  }

  private userPrefix(routeName: string, user?: SessionUser | null): string {
    if (user?.roles?.includes('ROLE_ADMIN')) return '/admin';
    if (user?.roles?.includes('ROLE_USER')) return '/user';
    if (routeName.startsWith('/auth')) return '';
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
