import { Injectable } from '@angular/core';
import { environment } from '@env/environment';

/**
 * Thin wrapper around the Google Identity Services (GIS) library.
 *
 * Exposes a single `prompt()` method that opens the Google One Tap / popup
 * and resolves with the `id_token` (a JWT) or rejects on user cancellation.
 *
 * The GIS script (`https://accounts.google.com/gsi/client`) must be loaded
 * in `index.html` before this service is used.
 */
@Injectable({ providedIn: 'root' })
export class GoogleAuthService {

  /**
   * Opens the Google sign-in popup and returns the raw `id_token` JWT.
   * Rejects if the user closes the popup or GIS is not loaded.
   */
  public prompt(): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const google = (window as unknown as { google?: GoogleGlobal }).google;
      if (!google?.accounts?.id) {
        reject(new Error('Google Identity Services not loaded'));
        return;
      }

      const clientId = (environment as Record<string, unknown>)['googleClientId'] as string;
      if (!clientId) {
        reject(new Error('Google Client ID not configured'));
        return;
      }

      google.accounts.id.initialize({
        client_id: clientId,
        callback: (response: GoogleCredentialResponse) => {
          if (response.credential) {
            resolve(response.credential);
          } else {
            reject(new Error('No credential in Google response'));
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      // Render a hidden button and click it programmatically to trigger the
      // popup flow. This is more reliable than `google.accounts.id.prompt()`
      // which only works for One Tap and can be suppressed by the browser.
      google.accounts.id.prompt((notification: GooglePromptNotification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          // One Tap suppressed — fall back to the renderButton approach.
          this.fallbackPopup(google, clientId, resolve, reject);
        }
      });
    });
  }

  private fallbackPopup(
    google: GoogleGlobal,
    clientId: string,
    resolve: (token: string) => void,
    reject: (err: Error) => void,
  ): void {
    // Create a temporary off-screen container for the Google button
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.top = '-9999px';
    container.style.left = '-9999px';
    document.body.appendChild(container);

    google.accounts.id.renderButton(container, {
      type: 'standard',
      size: 'large',
    });

    // Click the rendered button's iframe or div to trigger the popup
    setTimeout(() => {
      const btn = container.querySelector('[role="button"]') as HTMLElement | null;
      if (btn) {
        btn.click();
      } else {
        document.body.removeChild(container);
        reject(new Error('Could not render Google sign-in button'));
      }
      // Clean up the container after a delay
      setTimeout(() => {
        if (document.body.contains(container)) {
          document.body.removeChild(container);
        }
      }, 60000);
    }, 100);
  }
}

// --- Google Identity Services type declarations ---

interface GoogleCredentialResponse {
  credential: string;
  select_by?: string;
}

interface GooglePromptNotification {
  isNotDisplayed(): boolean;
  isSkippedMoment(): boolean;
  isDismissedMoment(): boolean;
  getMomentType(): string;
  getNotDisplayedReason(): string;
  getSkippedReason(): string;
  getDismissedReason(): string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  prompt(momentListener?: (notification: GooglePromptNotification) => void): void;
  renderButton(
    parent: HTMLElement,
    options: { type?: string; size?: string; theme?: string; text?: string; shape?: string; width?: number },
  ): void;
  revoke(hint: string, callback?: () => void): void;
}

interface GoogleGlobal {
  accounts: {
    id: GoogleAccountsId;
  };
}
