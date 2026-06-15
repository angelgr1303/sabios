import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { TranslocoService } from '@ngneat/transloco';

/**
 * Everything the share card + caption need to describe one user's prediction
 * for a single match. Flags are passed in already resolved to emoji (the
 * caller uses `FlagPipe`) so this service stays free of the FIFA→ISO map.
 */
export interface ShareCardData {
  homeCode: string;
  awayCode: string;
  homeFlag: string;
  awayFlag: string;
  myHome: number;
  myAway: number;
  isJoker: boolean;
  leagueName?: string;
  stage?: string;
  status: string;
  realHome?: number | null;
  realAway?: number | null;
  pointsAwarded?: number;
}

/**
 * Turns a user's match prediction into a branded, shareable PNG and hands it to
 * the native share sheet (Capacitor Share) or the Web Share API (PWA).
 *
 * Why a hand-drawn `<canvas>` instead of html2canvas: the only "graphics" we
 * need are flag emoji (rendered with `fillText`) and text — there are NO
 * external images, so the canvas is never CORS-tainted and `toBlob()` always
 * succeeds across WKWebView / Android WebView / mobile PWA. It is deterministic
 * and 100% on-brand, which html2canvas (with Ionic shadow DOM + emoji quirks)
 * is not.
 *
 * Growth intent: every image carries `sabiosporra.com` + `#SabiosPorra` so a
 * shared prediction is free advertising that points back to the app. We cannot
 * auto-post to X/Instagram without their OAuth APIs, so we open the platform
 * share sheet with a suggested caption and let the user pick the network.
 */
@Injectable({ providedIn: 'root' })
export class PredictionShareService {
  private readonly transloco = inject(TranslocoService);

  /** Square 1080×1080 — valid for X and Instagram feed. */
  private static readonly SIZE = 1080;

  public async sharePrediction(data: ShareCardData): Promise<void> {
    const blob = await this.renderCard(data);
    const caption = this.buildCaption(data);
    const fileName = `sabios-prediccion-${data.homeCode}-${data.awayCode}.png`;
    const dialogTitle = this.transloco.translate('share.dialogTitle');

    if (Capacitor.isNativePlatform()) {
      const base64 = await this.blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache,
      });
      const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
      await Share.share({ title: dialogTitle, text: caption, files: [uri ?? written.uri], dialogTitle });
      return;
    }

    // Web / PWA: Web Share API Level 2 (files). iOS Safari + Android Chrome
    // support it; otherwise fall back to a plain download + copyable caption.
    const file = new File([blob], fileName, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ text: caption, files: [file] });
      } catch (err) {
        // User dismissed the share sheet — not an error worth surfacing.
        if ((err as Error)?.name === 'AbortError') return;
        throw err;
      }
      return;
    }

    this.downloadFallback(blob, fileName);
    // Signal the caller so it can show "image downloaded, paste the caption".
    throw new ShareFallbackError(caption);
  }

  // ---- caption ---------------------------------------------------------------

  private buildCaption(data: ShareCardData): string {
    const base = {
      home: data.homeCode,
      away: data.awayCode,
      h: data.myHome,
      a: data.myAway,
    };
    if (this.isFinished(data)) {
      const pts = data.pointsAwarded ?? 0;
      return pts > 0
        ? this.transloco.translate('share.captionPost', { ...base, pts })
        : this.transloco.translate('share.captionPostNoPoints', base);
    }
    return this.transloco.translate('share.captionPre', base);
  }

  private isFinished(data: ShareCardData): boolean {
    return data.status === 'finished'
      && data.realHome != null && data.realAway != null;
  }

  // ---- canvas card -----------------------------------------------------------

  private async renderCard(data: ShareCardData): Promise<Blob> {
    const S = PredictionShareService.SIZE;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');

    // Brand navy gradient background.
    const bg = ctx.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, '#0b1d3a');
    bg.addColorStop(1, '#0e2a52');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // Subtle gold ring frame.
    ctx.strokeStyle = 'rgba(244, 201, 93, 0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(40, 40, S - 80, S - 80);

    ctx.textAlign = 'center';
    const cx = S / 2;

    // Wordmark.
    ctx.fillStyle = '#f4c95d';
    ctx.font = '800 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('SABIOS', cx, 150);

    // Context line (league + stage).
    const context = [data.leagueName, data.stage].filter(Boolean).join(' · ');
    if (context) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '600 30px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(context.toUpperCase(), cx, 210);
    }

    // "MI PREDICCIÓN" label.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(this.transloco.translate('share.cardLabel').toUpperCase(), cx, 300);

    // Flags + codes + predicted score.
    const flagY = 470;
    const leftX = cx - 320;
    const rightX = cx + 320;
    ctx.font = '160px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(data.homeFlag, leftX, flagY);
    ctx.fillText(data.awayFlag, rightX, flagY);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 56px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(data.homeCode, leftX, flagY + 90);
    ctx.fillText(data.awayCode, rightX, flagY + 90);

    // Predicted score (gold, large).
    ctx.fillStyle = '#f4c95d';
    ctx.font = '900 170px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`${data.myHome} - ${data.myAway}`, cx, flagY + 50);

    // Joker badge.
    if (data.isJoker) {
      ctx.fillStyle = '#f4c95d';
      ctx.font = '800 30px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('★ JOKER ×2 ★', cx, flagY + 150);
    }

    // Adaptive footer block.
    ctx.fillStyle = '#ffffff';
    if (this.isFinished(data)) {
      ctx.font = '700 40px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(
        this.transloco.translate('share.realResult', { h: data.realHome, a: data.realAway }),
        cx, 800,
      );
      const pts = data.pointsAwarded ?? 0;
      if (pts > 0) {
        ctx.fillStyle = '#3ddc84';
        ctx.font = '900 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
        ctx.fillText(this.transloco.translate('share.points', { pts }), cx, 880);
      }
    } else {
      ctx.font = '700 46px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(this.transloco.translate('share.challenge'), cx, 840);
    }

    // Attribution band (the whole point: free advertising).
    ctx.fillStyle = '#f4c95d';
    ctx.font = '800 42px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('sabiosporra.com', cx, S - 130);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '700 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('#SabiosPorra', cx, S - 80);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('canvas toBlob returned null'))),
        'image/png',
      );
    });
  }

  // ---- helpers ---------------------------------------------------------------

  /** Strips the `data:image/png;base64,` prefix Filesystem.writeFile rejects. */
  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onloadend = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1] ?? '');
      };
      reader.readAsDataURL(blob);
    });
  }

  private downloadFallback(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Raised when no share API is available and we fell back to a download. Carries
 * the caption so the page can toast "image downloaded — paste this text".
 */
export class ShareFallbackError extends Error {
  constructor(public readonly caption: string) {
    super('share-fallback');
    this.name = 'ShareFallbackError';
  }
}
