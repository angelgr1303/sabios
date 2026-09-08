import { ChangeDetectionStrategy, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { MeApi } from '@domain/service/api/me.api';
import { CoinApi } from '@domain/service/api/coin.api';
import { PushNotificationsService } from '@domain/service/push/push-notifications.service';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { isPro } from '@domain/model/league.model';
import { defaultError } from '@domain/function/bus.helper';
import { ThemeService, ThemePreference } from '@domain/service/theme/theme.service';
import { VERSION } from '../../../version';

/**
 * Profile tab. Inline-editable display name, logout, and a small "Sobre Sabios"
 * blurb. All other settings live in dedicated pages reachable from here later.
 */
@Component({
  selector: 'app-home-me-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, IonicModule, TranslocoModule, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: transparent; --border-width: 0;">
        <ion-title style="--color: transparent;">{{ t('home.tabs.me') }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Hero band -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-6 pb-12"
           style="padding-top: calc(1.5rem + env(safe-area-inset-top));">
        <div class="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-blue-500/20 blur-[50px] pointer-events-none"></div>

        <div class="relative flex flex-col items-center text-center gap-3 pt-4">
          <div class="relative">
            <div class="absolute inset-0 rounded-full bg-sabios-accent/30 blur-2xl"></div>
            <app-avatar
              [displayName]="me?.displayName || me?.email"
              [userId]="me?.id"
              [avatarUrl]="me?.avatarUrl"
              [size]="96">
            </app-avatar>
          </div>
          <div>
            <h1 class="font-display text-2xl font-extrabold tracking-tight">
              {{ me?.displayName ?? me?.email ?? t('me.avatar.anonymous') }}
            </h1>
            <p class="text-sm text-white/70">{{ me?.email }}</p>
          </div>

          <!-- Prediction streak chip (derived from the coin ledger). Only shown
               when the user has an active streak so it doesn't clutter the hero. -->
          @if (streak > 0) {
            <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full
                        bg-sabios-glass backdrop-blur-md ring-1 ring-white/20
                        text-xs font-bold"
                 [title]="t('streak.hint')">
              <span aria-hidden="true">🔥</span>
              <span>{{ t(streak === 1 ? 'streak.label_one' : 'streak.label_other', { count: streak }) }}</span>
            </div>
          }

          <!-- Avatar upload (PRO/PLATINUM only) -->
          <button
            type="button"
            (click)="onChangePhotoClick()"
            class="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full
                   bg-sabios-glass backdrop-blur-md ring-1 ring-white/20
                   text-xs font-semibold hover:bg-white/15 active:scale-95 transition-all"
            [class.opacity-80]="!hasProLeague">
            @if (hasProLeague) {
              <ion-icon name="camera" class="text-sabios-accent"></ion-icon>
              <span>{{ t('me.avatar.change') }}</span>
            } @else {
              <span aria-hidden="true">🔒</span>
              <span>{{ t('me.avatar.change') }}</span>
              <span class="text-[10px] text-sabios-accent ml-0.5">PRO</span>
            }
          </button>
          @if (!hasProLeague) {
            <p class="text-[11px] text-white/55 mt-0.5">
              {{ t('me.avatar.proRequired') }}
            </p>
          }
          <input
            #avatarInput
            type="file"
            accept="image/*"
            class="hidden"
            (change)="onAvatarFileSelected($event)" />
        </div>
      </div>

      <!-- Content -->
      <div class="-mt-6 px-4 pb-24 relative z-10 flex flex-col gap-4">
        <!-- Editable display name -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted">
              {{ t('me.nameLabel') }}
            </span>
            @if (!editingName) {
              <button
                type="button"
                (click)="startEditingName()"
                class="text-xs font-bold text-sabios-primary inline-flex items-center gap-1">
                <ion-icon name="create-outline"></ion-icon>
                {{ t('me.editName') }}
              </button>
            }
          </div>
          @if (editingName) {
            <div class="flex flex-col gap-3">
              <input
                [formControl]="nameControl"
                class="w-full px-4 py-3 rounded-xl bg-sabios-bg ring-2 ring-sabios-accent
                       font-semibold text-sabios-primary text-base outline-none"
                [placeholder]="t('me.namePlaceholder')" />
              <div class="flex gap-2">
                <button
                  type="button"
                  (click)="cancelName()"
                  class="flex-1 py-2.5 rounded-xl bg-sabios-bg text-sabios-muted font-semibold">
                  {{ t('common.cancel') }}
                </button>
                <button
                  type="button"
                  (click)="saveName()"
                  [disabled]="nameControl.invalid"
                  class="flex-1 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary font-extrabold
                         shadow-sabios-glow disabled:opacity-50 disabled:shadow-none">
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          } @else {
            <div class="font-display text-xl font-extrabold text-sabios-primary">
              {{ me?.displayName ?? me?.email }}
            </div>
          }
        </div>

        <!-- Logros y estadísticas -->
        <button
          type="button"
          (click)="openAchievements()"
          class="w-full rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4
                 flex items-center gap-4 hover:bg-sabios-bg transition-colors text-left">
          <div class="w-10 h-10 rounded-xl bg-sabios-accent/15 flex items-center justify-center">
            <ion-icon name="trophy" class="text-xl text-sabios-accent"></ion-icon>
          </div>
          <div class="flex-1">
            <div class="font-bold text-sabios-primary">{{ t('me.achievements.title') }}</div>
            <div class="text-xs text-sabios-muted">{{ t('me.achievements.subtitle') }}</div>
          </div>
          <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
        </button>

        <!-- Theme picker -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4">
          <div class="flex items-center gap-3 mb-3">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="contrast" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1">
              <div class="font-bold text-sabios-primary">{{ t('me.appearance.title') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.appearance.subtitle') }}</div>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-1.5">
            @for (opt of themeOptions; track opt.value) {
              <button
                type="button"
                (click)="setTheme(opt.value)"
                [class.sabios-theme-btn-active]="theme === opt.value"
                class="sabios-theme-btn">
                <ion-icon [name]="opt.icon" class="text-base"></ion-icon>
                <span class="text-xs font-semibold mt-1">{{ t(opt.labelKey) }}</span>
              </button>
            }
          </div>
        </div>

        <!-- Language picker hidden: the app is Spanish-only for now. The
             setLang() method + langOptions are kept for when we re-enable EN. -->
        @if (false) {
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4">
            <div class="flex items-center gap-3 mb-3">
              <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
                <ion-icon name="language" class="text-xl text-sabios-primary"></ion-icon>
              </div>
              <div class="flex-1">
                <div class="font-bold text-sabios-primary">{{ t('me.language.title') }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.language.subtitle') }}</div>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              @for (opt of langOptions; track opt.value) {
                <button
                  type="button"
                  (click)="setLang(opt.value)"
                  [class.sabios-theme-btn-active]="currentLang === opt.value"
                  class="sabios-theme-btn">
                  <span class="text-base">{{ opt.flag }}</span>
                  <span class="text-xs font-semibold mt-1">{{ t(opt.labelKey) }}</span>
                </button>
              }
            </div>
          </div>
        }

        <!-- Notificaciones -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-100">
            <div class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted">
              {{ t('me.notifications.title') }}
            </div>
          </div>
          <div class="flex items-center gap-4 px-4 py-3">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="mail-outline" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1">
              <div class="font-bold text-sabios-primary">{{ t('me.notifications.emailLabel') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.notifications.emailHint') }}</div>
            </div>
            <ion-toggle
              [(ngModel)]="emailNotifications"
              (ngModelChange)="onEmailToggle($any($event))"
              color="warning">
            </ion-toggle>
          </div>
          @if (pushAvailable) {
            <div class="h-px bg-slate-100"></div>
            <div class="flex items-center gap-4 px-4 py-3">
              <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
                <ion-icon name="notifications-outline" class="text-xl text-sabios-primary"></ion-icon>
              </div>
              <div class="flex-1">
                <div class="font-bold text-sabios-primary">{{ t('me.notifications.pushLabel') }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.notifications.pushHint') }}</div>
              </div>
              <ion-toggle
                [(ngModel)]="pushNotifications"
                (ngModelChange)="onPushToggle($any($event))"
                color="warning">
              </ion-toggle>
            </div>
          }
        </div>

        <!-- Cuenta -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-100">
            <div class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted">
              {{ t('me.account.title') }}
            </div>
          </div>

          <!-- Admin panel link (only visible to ROLE_ADMIN). Discreet — gold
               accent on the icon so admins recognise it without making
               regular users jealous. -->
          @if (isAdmin) {
            <button
              type="button"
              (click)="openAdmin()"
              class="w-full flex items-center gap-4 px-4 py-4 hover:bg-sabios-bg transition-colors">
              <div class="w-10 h-10 rounded-xl bg-sabios-accent/15 flex items-center justify-center">
                <ion-icon name="shield-checkmark" class="text-xl text-sabios-accent"></ion-icon>
              </div>
              <div class="flex-1 text-left">
                <div class="font-bold text-sabios-primary">{{ t('me.account.admin') }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.account.adminHint') }}</div>
              </div>
              <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
            </button>

            <div class="h-px bg-slate-100"></div>
          }

          <button
            type="button"
            (click)="openAbout()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-sabios-bg transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="information-circle" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-primary">{{ t('me.account.about') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.account.aboutHint') }}</div>
            </div>
            <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
          </button>

          <div class="h-px bg-slate-100"></div>

          <button
            type="button"
            (click)="openPrivacy()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-sabios-bg transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="shield-checkmark-outline" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-primary">{{ t('me.account.privacy') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.account.privacyHint') }}</div>
            </div>
            <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
          </button>

          <div class="h-px bg-slate-100"></div>

          <button
            type="button"
            (click)="openTerms()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-sabios-bg transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-primary/10 flex items-center justify-center">
              <ion-icon name="document-text-outline" class="text-xl text-sabios-primary"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-primary">{{ t('me.account.terms') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.account.termsHint') }}</div>
            </div>
            <ion-icon name="chevron-forward" class="text-sabios-muted"></ion-icon>
          </button>

          <div class="h-px bg-slate-100"></div>

          <button
            type="button"
            (click)="logout()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-red-50 transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-danger/10 flex items-center justify-center">
              <ion-icon name="log-out-outline" class="text-xl text-sabios-danger"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-danger">{{ t('me.account.logout') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.account.logoutHint') }}</div>
            </div>
          </button>

          <div class="h-px bg-slate-100"></div>

          <button
            type="button"
            (click)="deleteAccount()"
            class="w-full flex items-center gap-4 px-4 py-4 hover:bg-red-50 transition-colors">
            <div class="w-10 h-10 rounded-xl bg-sabios-danger/15 flex items-center justify-center">
              <ion-icon name="trash-outline" class="text-xl text-sabios-danger"></ion-icon>
            </div>
            <div class="flex-1 text-left">
              <div class="font-bold text-sabios-danger">{{ t('me.account.deleteAccount') }}</div>
              <div class="text-xs text-sabios-muted">{{ t('me.account.deleteHint') }}</div>
            </div>
          </button>
        </div>

        <!-- Follow us on social -->
        <div class="flex items-center justify-center gap-3 mt-5">
          <a href="https://www.tiktok.com/@sabiosporra.com" target="_blank" rel="noopener"
             aria-label="Sabios Porra en TikTok"
             class="w-11 h-11 inline-flex items-center justify-center rounded-full
                    ring-1 ring-sabios-muted/30 text-sabios-muted
                    hover:text-sabios-primary hover:ring-sabios-accent active:scale-95 transition-all">
            <ion-icon name="logo-tiktok" class="text-xl"></ion-icon>
          </a>
          <a href="https://www.instagram.com/sabiosporra" target="_blank" rel="noopener"
             aria-label="Sabios Porra en Instagram"
             class="w-11 h-11 inline-flex items-center justify-center rounded-full
                    ring-1 ring-sabios-muted/30 text-sabios-muted
                    hover:text-sabios-primary hover:ring-sabios-accent active:scale-95 transition-all">
            <ion-icon name="logo-instagram" class="text-xl"></ion-icon>
          </a>
          <a href="https://x.com/sabiosporra" target="_blank" rel="noopener"
             aria-label="Sabios Porra en Twitter/X"
             class="w-11 h-11 inline-flex items-center justify-center rounded-full
                    ring-1 ring-sabios-muted/30 text-sabios-muted
                    hover:text-sabios-primary hover:ring-sabios-accent active:scale-95 transition-all">
            <ion-icon name="logo-x" class="text-xl"></ion-icon>
          </a>
        </div>

        <!-- Footer tagline -->
        <div class="text-center text-[11px] text-sabios-muted mt-4 px-6">
          <p class="font-semibold tracking-wide">{{ t('me.footer') }}</p>
          <p>{{ t('me.footerSubtitle') }}</p>
        </div>
      </div>
    </ion-content>
    </ng-container>
  `,
  styles: [`
    ion-content { --background: var(--sabios-bg); }
    .sabios-theme-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 48px;
      padding: 10px 6px;
      border-radius: 12px;
      background: rgba(148, 163, 184, 0.12);
      color: var(--sabios-muted);
      transition: transform var(--sb-dur-fast) var(--sb-ease-out),
                  box-shadow var(--sb-dur-fast) var(--sb-ease-out);
    }
    .sabios-theme-btn:active { transform: scale(0.96); }
    :host-context(.dark) .sabios-theme-btn { background: rgba(255, 255, 255, 0.05); }
    .sabios-theme-btn-active,
    :host-context(.dark) .sabios-theme-btn-active {
      background: var(--sb-grad-gold) !important;
      color: #0b1d3a !important;
      box-shadow: var(--sb-glow-gold), var(--sb-inset-hi);
    }
  `],
})
export class HomeMePage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly meApi = inject(MeApi);
  private readonly leagueApi = inject(LeagueApi);
  private readonly coinApi = inject(CoinApi);
  private readonly bootstrap = inject(Bootstrap);
  private readonly themeService = inject(ThemeService);
  private readonly push = inject(PushNotificationsService);
  private readonly transloco = inject(TranslocoService);

  @ViewChild('avatarInput') private readonly avatarInput?: ElementRef<HTMLInputElement>;

  public me: SessionUser | null = null;
  /** Current prediction streak, derived from the coin ledger. 0 = none/unknown. */
  public streak = 0;
  public editingName = false;
  public hasProLeague = false;
  private firstLeagueId: string | null = null;
  public isAdmin = false;
  public emailNotifications = true;
  public pushNotifications = true;
  /** El toggle de push solo se muestra cuando el canal del SO existe de
   *  verdad (en nativo depende de environment.pushEnabled) — un toggle que
   *  solo cambia la preferencia del backend sin registro APNs/FCM engaña. */
  protected get pushAvailable(): boolean { return this.push.isSupported(); }
  public showPushPrompt = false;
  public theme: ThemePreference = 'system';
  public readonly themeOptions: { value: ThemePreference; labelKey: string; icon: string }[] = [
    { value: 'light',  labelKey: 'me.appearance.light',  icon: 'sunny' },
    { value: 'dark',   labelKey: 'me.appearance.dark', icon: 'moon' },
    { value: 'system', labelKey: 'me.appearance.auto',   icon: 'phone-portrait' },
  ];
  public currentLang = 'es';
  public readonly langOptions: { value: string; labelKey: string; flag: string }[] = [
    { value: 'es', labelKey: 'me.language.es', flag: '🇪🇸' },
    { value: 'en', labelKey: 'me.language.en', flag: '🇬🇧' },
  ];
  public readonly nameControl = new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] });

  public ngOnInit(): void {
    this.theme = this.themeService.getPreference();
    this.currentLang = this.transloco.getActiveLang();
    this.subscribe(this.authApi.me$(), (me) => {
      this.me = me;
      if (!this.editingName) this.nameControl.setValue(me?.displayName ?? me?.email ?? '', { emitEvent: false });
      // Sync the toggle UI with backend-authoritative state. `?? true` keeps
      // older sessions (pre-notification-stack) defaulting to on.
      this.emailNotifications = me?.emailNotificationsEnabled ?? true;
      this.pushNotifications = me?.pushNotificationsEnabled ?? true;
      this.isAdmin = me?.roles?.includes('ROLE_ADMIN') ?? false;
    });
    // Whether the user belongs to a PRO/PLATINUM league — gates the avatar
    // upload. Refetch on entering this tab: relying only on the cached list
    // left members blocked when the owner upgraded the league AFTER their last
    // sync (their cache still said "free"), or when they opened this tab before
    // the leagues tab had populated the cache. Reported 2026-09-08.
    this.subscribe(this.leagueApi.all$(), (leagues) => {
      this.hasProLeague = leagues.some((l) => isPro(l));
      this.firstLeagueId = leagues[0]?.id ?? null;
      this.cdr.markForCheck();
    });
    this.leagueApi.fetchAll().catch(() => { /* la caché sirve de respaldo */ });

    // Show the soft push permission prompt if applicable.
    this.showPushPrompt = this.push.shouldShowPrompt();

    // Derive the prediction streak from the coin ledger. There's no dedicated
    // streak endpoint, so we count the `prediction_streak` bonus entries per
    // league/competition (refId = "{leagueId}:{competition}:{matchday}:{userId}")
    // and surface the largest run as the user's best active streak. Best-effort.
    void this.loadStreak();
  }

  private async loadStreak(): Promise<void> {
    try {
      const { rows: entries } = await this.coinApi.fetchHistory(100, 0);
      const perLeague = new Map<string, Set<string>>();
      for (const e of entries) {
        if (e.reason !== 'prediction_streak') continue;
        // refId: leagueId:competition:matchday:userId
        const parts = (e.refId ?? '').split(':');
        if (parts.length < 3) continue;
        const groupKey = parts[0] + ':' + parts[1];
        const matchday = parts[2];
        if (!perLeague.has(groupKey)) perLeague.set(groupKey, new Set());
        perLeague.get(groupKey)!.add(matchday);
      }
      let best = 0;
      for (const days of perLeague.values()) best = Math.max(best, days.size);
      this.streak = best;
      this.cdr.markForCheck();
    } catch {
      // Non-fatal: the chip simply stays hidden.
    }
  }

  public setLang(lang: string): void {
    this.currentLang = lang;
    this.transloco.setActiveLang(lang);
    localStorage.setItem('__sabios_lang__', lang);
  }

  public setTheme(value: ThemePreference): void {
    this.theme = value;
    this.themeService.setPreference(value);
  }

  /**
   * User tapped "Si, activar" on the push prompt. Request browser permission,
   * subscribe, forward to backend.
   */
  protected async acceptPushPrompt(): Promise<void> {
    this.showPushPrompt = false;
    this.cdr.markForCheck();
    try {
      await this.push.activate();
      // If the browser granted permission, also flip the backend toggle on.
      if (Notification.permission === 'granted') {
        this.pushNotifications = true;
        await this.meApi.updateNotificationPreferences(this.emailNotifications, true);
        await this.toast.show(this.transloco.translate('me.notifications.enabledToast'), 'success');
      }
    } catch {
      // Non-fatal — the backend preference is already on.
    }
  }

  /**
   * User tapped "Mas tarde" on the push prompt.
   */
  protected dismissPushPrompt(): void {
    this.showPushPrompt = false;
    this.push.dismissPrompt();
    this.cdr.markForCheck();
  }

  protected startEditingName(): void {
    this.nameControl.setValue(this.me?.displayName ?? this.me?.email ?? '');
    this.editingName = true;
  }

  protected cancelName(): void {
    this.editingName = false;
    this.nameControl.setValue(this.me?.displayName ?? this.me?.email ?? '');
  }

  protected async saveName(): Promise<void> {
    const newName = this.nameControl.value.trim();
    if (!newName) return;
    try {
      await this.loading.wrap(this.meApi.updateDisplayName({ displayName: newName }), this.transloco.translate('common.loading'));
      this.editingName = false;
      await this.toast.show(this.transloco.translate('me.saveNameToast'), 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  /**
   * Tap handler for the "Cambiar foto" button. PRO/PLATINUM users open the
   * hidden file picker; FREE-only users see a friendly upsell alert that
   * routes to the upgrade page (the first PRO-eligible league they own — or
   * the leagues list if they have none).
   */
  /**
   * "Ver planes": la ruta global /premium/upgrade no existe — el upgrade es
   * por liga. Llevamos al usuario a la página de planes de su primera liga
   * (o al listado si aún no tiene ninguna).
   */
  private async navigateToUpgrade(): Promise<void> {
    if (this.firstLeagueId) {
      await this.router.navigate(['/leagues', this.firstLeagueId, 'upgrade']);
    } else {
      await this.router.navigate(['/home/leagues']);
    }
  }

  protected async onChangePhotoClick(): Promise<void> {
    if (!this.hasProLeague) {
      await this.alert.show({
        header: this.transloco.translate('me.avatar.proOnlyRequired'),
        message: this.transloco.translate('me.avatar.proHint'),
        buttons: [
          { text: this.transloco.translate('home.pushPrompt.later'), role: 'cancel' },
          {
            text: this.transloco.translate('me.avatar.viewPlans'),
            handler: () => { void this.navigateToUpgrade(); },
          },
        ],
      });
      return;
    }
    this.avatarInput?.nativeElement.click();
  }

  protected async onAvatarFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;
    // Reset the input so re-picking the same file fires `change` again.
    input.value = '';

    if (!file.type.startsWith('image/')) {
      await this.alert.show({
        header: this.transloco.translate('me.avatar.invalidFile'),
        message: this.transloco.translate('me.avatar.invalidFileHint'),
        buttons: [this.transloco.translate('common.ok')],
      });
      return;
    }
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      await this.alert.show({
        header: this.transloco.translate('me.avatar.tooLarge'),
        message: this.transloco.translate('me.avatar.tooLargeHint'),
        buttons: [this.transloco.translate('common.ok')],
      });
      return;
    }

    try {
      await this.loading.wrap(this.meApi.uploadAvatar(file), this.transloco.translate('common.loading'));
      await this.toast.show(this.transloco.translate('me.avatar.updated'), 'success');
      this.cdr.markForCheck();
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 402) {
        await this.alert.show({
          header: this.transloco.translate('me.avatar.proFeature'),
          message: this.transloco.translate('me.avatar.proFeatureHint'),
          buttons: [
            { text: this.transloco.translate('common.close'), role: 'cancel' },
            {
              text: this.transloco.translate('me.avatar.viewPlans'),
              handler: () => { void this.navigateToUpgrade(); },
            },
          ],
        });
        return;
      }
      await this.alert.show({
        header: this.transloco.translate('me.avatar.uploadError'),
        message: defaultError(err, this.transloco.translate('common.retryLater')),
        buttons: [this.transloco.translate('common.ok')],
      });
    }
  }

  protected async openAchievements(): Promise<void> {
    await this.router.navigate(['/me/achievements']);
  }

  protected async openAdmin(): Promise<void> {
    await this.router.navigate(['/admin/dashboard']);
  }

  protected async openPrivacy(): Promise<void> {
    await this.router.navigate(['/privacy']);
  }

  protected async openTerms(): Promise<void> {
    await this.router.navigate(['/terminos']);
  }

  protected async openAbout(): Promise<void> {
    await this.alert.show({
      header: this.transloco.translate('me.account.about'),
      message:
        this.transloco.translate('me.aboutModal') + '\n\n' +
        `Versión ${VERSION}`,
      buttons: [this.transloco.translate('common.close')],
      cssClass: 'sabios-alert-preline',
    });
  }

  protected async logout(): Promise<void> {
    const confirmed = await this.alert.confirm(
      this.transloco.translate('me.account.logout'),
      this.transloco.translate('me.account.logoutConfirm'),
    );
    if (!confirmed) return;
    try { await this.push.shutdown(); } catch { /* best-effort */ }
    await this.authApi.logout();
    this.bootstrap.resetAllStores();
    await this.router.navigate(['/landing']);
  }

  protected async onEmailToggle(next: boolean): Promise<void> {
    const previous = !next;
    try {
      await this.meApi.updateNotificationPreferences(next, this.pushNotifications);
    } catch (err) {
      this.emailNotifications = previous;
      this.cdr.markForCheck();
      await this.alert.show({
        header: this.transloco.translate('me.notifications.updateError'),
        message: defaultError(err, this.transloco.translate('me.notifications.retryHint')),
        buttons: [this.transloco.translate('common.ok')],
      });
    }
  }

  protected async onPushToggle(next: boolean): Promise<void> {
    const previous = !next;
    try {
      await this.meApi.updateNotificationPreferences(this.emailNotifications, next);
      if (next) {
        // Activating push -> request browser permission + subscribe via Web
        // Push API. Non-fatal: the backend preference is already on; the
        // bootstrap pass next session will retry if permission was granted.
        try { await this.push.activate(); } catch { /* swallow */ }
      } else {
        try { await this.push.deactivate(); } catch { /* swallow */ }
      }
    } catch (err) {
      this.pushNotifications = previous;
      this.cdr.markForCheck();
      await this.alert.show({
        header: this.transloco.translate('me.notifications.updateError'),
        message: defaultError(err, this.transloco.translate('me.notifications.retryHint')),
        buttons: [this.transloco.translate('common.ok')],
      });
    }
  }

  protected async deleteAccount(): Promise<void> {
    const confirmed = await this.alert.confirm(
      this.transloco.translate('me.account.deleteAccount'),
      this.transloco.translate('me.account.deleteConfirm'),
    );
    if (!confirmed) return;
    try {
      await this.loading.wrap(this.meApi.deleteAccount(), 'Borrando cuenta…');
      try { await this.push.shutdown(); } catch { /* ignore */ }
      await this.authApi.logout();
      this.bootstrap.resetAllStores();
      await this.router.navigate(['/landing']);
    } catch (err) {
      await this.alert.show({
        header: this.transloco.translate('me.account.deleteError'),
        message: defaultError(err, this.transloco.translate('common.retryLater')),
        buttons: [this.transloco.translate('common.ok')],
      });
    }
  }
}
