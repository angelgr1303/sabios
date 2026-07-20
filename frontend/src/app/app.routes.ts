import { Routes } from '@angular/router';

// TODO(merge): The user/unauth guards in the spec are named `authGuard` /
// `unauthGuard` from `domain/security/`. The current skeleton ships with class
// guards `UserGuard` / `AdminGuard`. We use those here; the sibling agent will
// add `authGuard` / `unauthGuard` functional guards and we'll swap at merge.
import { AdminGuard } from '@domain/security/admin.guard';
import { UserGuard } from '@domain/security/user.guard';
import { redirectByAuthGuard } from './guards/redirect-by-auth.guard';
import { unauthOnlyGuard } from './guards/unauth-only.guard';

export const appRoutes: Routes = [
  // Root: authed users go to /home; anonymous users get the landing rendered
  // in place (no redirect). This makes "/" — the strongest URL for SEO — serve
  // the keyword content directly, instead of bouncing to /landing.
  {
    path: '',
    pathMatch: 'full',
    canActivate: [redirectByAuthGuard],
    loadComponent: () =>
      import('@app/ui/landing/landing.page').then((m) => m.LandingPage),
  },

  // -------------------------------------------------------------------------
  // Public / anonymous
  // -------------------------------------------------------------------------
  // Legacy /landing → consolidate onto "/" so Google sees a single home URL
  // and any old bookmarks/backlinks resolve cleanly.
  {
    path: 'landing',
    redirectTo: '',
    pathMatch: 'full',
  },

  {
    path: 'privacy',
    loadComponent: () =>
      import('@app/ui/legal/privacy.page').then((m) => m.PrivacyPage),
  },
  {
    path: 'terminos',
    loadComponent: () =>
      import('@app/ui/legal/terminos.page').then((m) => m.TerminosPage),
  },
  {
    // URL pública exigida por el Data Safety de Google Play.
    path: 'eliminar-cuenta',
    loadComponent: () =>
      import('@app/ui/legal/eliminar-cuenta.page').then((m) => m.EliminarCuentaPage),
  },
  {
    path: 'about',
    loadComponent: () =>
      import('@app/ui/legal/about.page').then((m) => m.AboutPage),
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('@app/ui/legal/contact.page').then((m) => m.ContactPage),
  },

  // SEO content pages — public, no auth required. The app is now a generic
  // football-predictions app: the old World Cup pages became LaLiga pages.
  {
    path: 'laliga',
    loadComponent: () =>
      import('@app/ui/seo/laliga.page').then((m) => m.LaLigaPage),
  },
  {
    path: 'laliga/clasificacion',
    loadComponent: () =>
      import('@app/ui/seo/laliga-clasificacion.page').then((m) => m.LaLigaClasificacionPage),
  },
  {
    path: 'laliga/calendario',
    loadComponent: () =>
      import('@app/ui/seo/laliga-calendario.page').then((m) => m.LaLigaCalendarioPage),
  },
  // 301-style redirects from the retired World Cup URLs (preserves backlinks).
  { path: 'mundial/grupos', redirectTo: 'laliga/clasificacion', pathMatch: 'full' },
  { path: 'mundial/calendario', redirectTo: 'laliga/calendario', pathMatch: 'full' },
  { path: 'mundial-2026', redirectTo: 'laliga', pathMatch: 'full' },
  {
    path: 'como-jugar',
    loadComponent: () =>
      import('@app/ui/seo/como-jugar.page').then((m) => m.ComoJugarPage),
  },
  {
    path: 'reglas-puntuacion',
    loadComponent: () =>
      import('@app/ui/seo/reglas-puntuacion.page').then((m) => m.ReglasPuntuacionPage),
  },
  {
    path: 'preguntas-frecuentes',
    loadComponent: () =>
      import('@app/ui/seo/preguntas-frecuentes.page').then((m) => m.PreguntasFrecuentesPage),
  },
  {
    path: 'blog',
    loadComponent: () => import('@app/ui/blog/blog.page').then((m) => m.BlogPage),
  },
  {
    path: 'blog/:slug',
    loadComponent: () =>
      import('@app/ui/blog/blog-post.page').then((m) => m.BlogPostPage),
  },

  {
    path: 'auth/login',
    canActivate: [unauthOnlyGuard],
    loadComponent: () =>
      import('@app/ui/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'auth/register',
    canActivate: [unauthOnlyGuard],
    loadComponent: () =>
      import('@app/ui/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'auth/forgot-password',
    loadComponent: () =>
      import('@app/ui/auth/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'auth/reset-password',
    loadComponent: () =>
      import('@app/ui/auth/reset-password.page').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'auth/check-inbox',
    loadComponent: () =>
      import('@app/ui/auth/check-inbox.page').then((m) => m.CheckInboxPage),
  },
  {
    path: 'auth/verify-email',
    loadComponent: () =>
      import('@app/ui/auth/verify-email.page').then((m) => m.VerifyEmailPage),
  },

  // -------------------------------------------------------------------------
  // Native shell entry: anonymous users on iOS/Android land on the onboarding
  // carousel + mobile-specific login/register (the web keeps its landing). The
  // platform branch lives in redirectByAuthGuard.
  // -------------------------------------------------------------------------
  {
    path: 'onboarding',
    loadComponent: () =>
      import('@app/ui/onboarding/onboarding.page').then((m) => m.OnboardingPage),
  },
  {
    path: 'app-login',
    canActivate: [unauthOnlyGuard],
    loadComponent: () =>
      import('@app/ui/onboarding/app-login.page').then((m) => m.AppLoginPage),
  },
  {
    path: 'app-register',
    canActivate: [unauthOnlyGuard],
    loadComponent: () =>
      import('@app/ui/onboarding/app-register.page').then((m) => m.AppRegisterPage),
  },

  // -------------------------------------------------------------------------
  // Authenticated user tab shell
  // -------------------------------------------------------------------------
  {
    path: 'home',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/home/home.page').then((m) => m.HomePage),
    children: [
      { path: '', redirectTo: 'leagues', pathMatch: 'full' },
      {
        path: 'leagues',
        loadComponent: () =>
          import('@app/ui/home/home-leagues.page').then((m) => m.HomeLeaguesPage),
      },
      {
        path: 'matches',
        loadComponent: () =>
          import('@app/ui/home/home-matches.page').then((m) => m.HomeMatchesPage),
      },
      {
        path: 'tienda',
        loadComponent: () =>
          import('@app/ui/home/home-tienda.page').then((m) => m.HomeTiendaPage),
      },
      {
        path: 'me',
        loadComponent: () =>
          import('@app/ui/home/home-me.page').then((m) => m.HomeMePage),
      },
    ],
  },

  // -------------------------------------------------------------------------
  // User profile sub-pages
  // -------------------------------------------------------------------------
  {
    path: 'me/achievements',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/me/achievements.page').then((m) => m.AchievementsPage),
  },

  // -------------------------------------------------------------------------
  // Leagues
  // -------------------------------------------------------------------------
  {
    path: 'leagues/create',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/create/create-league.page').then((m) => m.CreateLeaguePage),
  },
  {
    path: 'leagues/join',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/join/join-league.page').then((m) => m.JoinLeaguePage),
  },
  {
    path: 'leagues/:id/leaderboard/history',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/detail/leaderboard-history.page').then((m) => m.LeaderboardHistoryPage),
  },
  {
    path: 'leagues/:id',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/detail/league-detail.page').then((m) => m.LeagueDetailPage),
  },
  {
    path: 'leagues/:id/predict/:type',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/predict/predict.page').then((m) => m.PredictPage),
  },
  {
    path: 'leagues/:id/reveal/:type',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/predict/predictions-reveal.page').then((m) => m.PredictionsRevealPage),
  },
  {
    path: 'leagues/:id/upgrade',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/premium/upgrade.page').then((m) => m.UpgradePage),
  },
  {
    path: 'leagues/:id/settings',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/leagues/settings/league-settings.page').then((m) => m.LeagueSettingsPage),
  },

  // -------------------------------------------------------------------------
  // Premium return URLs (Stripe Checkout success / cancel). Anonymous-safe so
  // the user always sees a friendly screen even if their session expired
  // while paying.
  // -------------------------------------------------------------------------
  {
    path: 'premium/success',
    loadComponent: () =>
      import('@app/ui/premium/success.page').then((m) => m.PremiumSuccessPage),
  },
  {
    path: 'premium/cancel',
    loadComponent: () =>
      import('@app/ui/premium/cancel.page').then((m) => m.PremiumCancelPage),
  },

  // -------------------------------------------------------------------------
  // Matches
  // -------------------------------------------------------------------------
  {
    path: 'matches/:id',
    canActivate: [UserGuard],
    loadComponent: () =>
      import('@app/ui/match/match.page').then((m) => m.MatchDetailPage),
  },

  // -------------------------------------------------------------------------
  // Admin panel — gated by AdminGuard (ROLE_ADMIN required).
  // -------------------------------------------------------------------------
  {
    path: 'admin',
    canActivate: [AdminGuard],
    loadComponent: () =>
      import('@app/ui/admin/shared/admin-layout.component').then((m) => m.AdminLayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('@app/ui/admin/dashboard/admin-dashboard.page').then((m) => m.AdminDashboardPage),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('@app/ui/admin/users/admin-users.page').then((m) => m.AdminUsersPage),
      },
      {
        path: 'leagues',
        loadComponent: () =>
          import('@app/ui/admin/leagues/admin-leagues.page').then((m) => m.AdminLeaguesPage),
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('@app/ui/admin/payments/admin-payments.page').then((m) => m.AdminPaymentsPage),
      },
      {
        path: 'coins',
        loadComponent: () =>
          import('@app/ui/admin/coins/admin-coins.page').then((m) => m.AdminCoinsPage),
      },
      {
        path: 'sync',
        loadComponent: () =>
          import('@app/ui/admin/sync/admin-sync.page').then((m) => m.AdminSyncPage),
      },
      {
        path: 'scoring',
        loadComponent: () =>
          import('@app/ui/admin/scoring/admin-scoring.page').then((m) => m.AdminScoringPage),
      },
      {
        path: 'resolve',
        loadComponent: () =>
          import('@app/ui/admin/resolve/admin-resolve-matches.page').then(
            (m) => m.AdminResolveMatchesPage,
          ),
      },
      {
        path: 'audit',
        loadComponent: () =>
          import('@app/ui/admin/audit/admin-audit.page').then((m) => m.AdminAuditPage),
      },
      {
        path: 'push',
        loadComponent: () =>
          import('@app/ui/admin/push/admin-push.page').then((m) => m.AdminPushPage),
      },
      {
        path: 'email',
        loadComponent: () =>
          import('@app/ui/admin/email/admin-email.page').then((m) => m.AdminEmailPage),
      },
    ],
  },

  // Fallback
  { path: '**', redirectTo: '' },
];
