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
  stage?: string;
  status: string;
  realHome?: number | null;
  realAway?: number | null;
  pointsAwarded?: number;
  /** PLATINUM per-match picks — rendered only when present. */
  mvpName?: string;
  scorerName?: string;
  /** Knockout-draw tie-break pick — rendered only when present. */
  tieKind?: 'extra_time' | 'penalty';
  /** Flag emoji (already resolved via FlagPipe) of the backed tie-break winner. */
  tieWinnerFlag?: string;
  /** Display name (or code) of the backed tie-break winner. */
  tieWinnerName?: string;
}

/** One segment of a global pick: an optional flag emoji before its label. */
export interface GlobalSharePart {
  /** Flag emoji already resolved by the caller (via FlagPipe), or undefined. */
  flag?: string;
  /** Text shown for this part (a team code, a player name, a score, …). */
  label: string;
}

/** One row of the globals summary card: a labelled prediction + its pick. */
export interface GlobalSummaryRow {
  /** Emoji that identifies the prediction (🏆, ⚽, 🥊, …). */
  emoji: string;
  /** Human label of the prediction, e.g. "Ganador del Mundial". */
  label: string;
  /** The pick as ordered parts; flag emoji already resolved by the caller. */
  parts: GlobalSharePart[];
}

/**
 * Everything the summary card + caption need: one image bundling EVERY global
 * prediction the user has placed (champion, Pichichi, finalists, …) as a list,
 * so the user shares them all with a single tap instead of one card per pick.
 */
export interface GlobalSummaryCardData {
  /** One row per placed global prediction, in display order. */
  rows: GlobalSummaryRow[];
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

  /**
   * Same pipeline as {@link sharePrediction} but bundles ALL the user's global
   * predictions into one image (a list) and opens the native/web share sheet.
   */
  public async shareGlobalsSummary(data: GlobalSummaryCardData): Promise<void> {
    const blob = await this.renderGlobalsSummaryCard(data);
    const caption = this.buildGlobalsCaption(data);
    const fileName = 'sabios-predicciones-globales.png';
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

    const file = new File([blob], fileName, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ text: caption, files: [file] });
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        throw err;
      }
      return;
    }

    this.downloadFallback(blob, fileName);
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

  /** Plain-text join of a row's pick parts, e.g. "España" or "BRA vs FRA". */
  private rowPickText(row: GlobalSummaryRow): string {
    return row.parts.map((p) => p.label).join(' ').trim();
  }

  private buildGlobalsCaption(data: GlobalSummaryCardData): string {
    const top = data.rows[0];
    const highlight = top ? `${top.label}: ${this.rowPickText(top)}` : '';
    return this.transloco.translate('share.captionGlobals', {
      count: data.rows.length,
      highlight,
    });
  }

  // ---- canvas card -----------------------------------------------------------

  private async renderCard(data: ShareCardData): Promise<Blob> {
    const S = PredictionShareService.SIZE;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');

    const cx = S / 2;
    await this.drawChrome(ctx, S, S, cx);

    // Stage line (league name intentionally omitted).
    if (data.stage) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '600 30px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(data.stage.toUpperCase(), cx, 226);
    }

    // "MI PREDICCIÓN" label.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(this.transloco.translate('share.cardLabel').toUpperCase(), cx, 316);

    // Flags + codes + predicted score. Flags/codes are centered by their real
    // ink bounding box (not textAlign:center) because measureText's advance for
    // flag emoji is unreliable on WebKit and would shift them off-centre.
    const flagY = 490;
    const leftX = cx - 330;
    const rightX = cx + 330;
    ctx.fillStyle = '#ffffff';
    ctx.font = '150px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    this.fillInkCentered(ctx, data.homeFlag, leftX, flagY);
    this.fillInkCentered(ctx, data.awayFlag, rightX, flagY);

    ctx.font = '800 56px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    this.fillInkCentered(ctx, data.homeCode, leftX, flagY + 95);
    this.fillInkCentered(ctx, data.awayCode, rightX, flagY + 95);

    // Predicted score (gold, large).
    ctx.fillStyle = '#f4c95d';
    ctx.font = '900 150px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`${data.myHome} - ${data.myAway}`, cx, flagY + 40);

    // Per-match extras — only when the user picked them. Tie-break first (it's
    // the headline add-on for a knockout draw), then PLATINUM MVP / goalscorer.
    // These lines start with an emoji, so they MUST be centered by ink bounds
    // (fillInkCentered) — plain textAlign:'center' mis-measures emoji on WebKit
    // and shifts the whole line to the right.
    let extraY = 648;
    const EXTRA_GAP = 52;
    ctx.font = '600 36px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    if (data.tieKind) {
      ctx.fillStyle = '#f4c95d';
      const icon = data.tieKind === 'penalty' ? '🥅' : '⏱️';
      const key = data.tieKind === 'penalty' ? 'share.tiePenaltyLine' : 'share.tieExtraTimeLine';
      const name = `${data.tieWinnerFlag ?? ''} ${data.tieWinnerName ?? ''}`.trim();
      this.fillInkCentered(ctx, `${icon} ${this.transloco.translate(key, { name })}`, cx, extraY);
      extraY += EXTRA_GAP;
    }
    if (data.mvpName) {
      ctx.fillStyle = '#f4c95d';
      this.fillInkCentered(ctx, `⭐ ${this.transloco.translate('share.mvpLine', { name: data.mvpName })}`, cx, extraY);
      extraY += EXTRA_GAP;
    }
    if (data.scorerName) {
      ctx.fillStyle = '#ffffff';
      this.fillInkCentered(ctx, `⚽ ${this.transloco.translate('share.scorerLine', { name: data.scorerName })}`, cx, extraY);
      extraY += EXTRA_GAP;
    }

    // Adaptive footer block — positioned below whatever extras rendered so it
    // never collides with them. (No emoji here, so plain centered fillText is OK.)
    ctx.fillStyle = '#ffffff';
    if (this.isFinished(data)) {
      const resultY = Math.max(806, extraY + 18);
      ctx.font = '700 40px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(
        this.transloco.translate('share.realResult', { h: data.realHome, a: data.realAway }),
        cx, resultY,
      );
      const pts = data.pointsAwarded ?? 0;
      if (pts > 0) {
        ctx.fillStyle = '#3ddc84';
        ctx.font = '900 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
        ctx.fillText(this.transloco.translate('share.points', { pts }), cx, resultY + 76);
      }
    } else {
      ctx.font = '700 46px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(this.transloco.translate('share.challenge'), cx, Math.max(840, extraY + 28));
    }

    this.drawAttribution(ctx, S, S, cx);

    return await this.toBlob(canvas);
  }

  // ---- globals summary card --------------------------------------------------

  private static readonly EMOJI_FAMILY =
    'system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  private static readonly SANS_FAMILY =
    'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  /**
   * Renders every global prediction the user placed as one branded list image.
   * The canvas height grows with the number of rows so 4 picks (free league) or
   * 12 (platinum) both look balanced. Same navy/gold chrome as the match card.
   */
  private async renderGlobalsSummaryCard(data: GlobalSummaryCardData): Promise<Blob> {
    const W = PredictionShareService.SIZE;
    const ROW_H = 138;
    const TOP = 348;   // header + title block
    const FOOT = 250;  // challenge line + attribution band
    const rows = data.rows;
    const H = TOP + rows.length * ROW_H + FOOT;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');

    const cx = W / 2;
    await this.drawChrome(ctx, W, H, cx);

    // Title + count.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4c95d';
    this.setFittedFont(ctx, this.transloco.translate('share.globalsTitle').toUpperCase(), '800', 48, W - 160);
    ctx.fillText(this.transloco.translate('share.globalsTitle').toUpperCase(), cx, 252);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `700 28px ${PredictionShareService.SANS_FAMILY}`;
    ctx.fillText(this.transloco.translate('share.globalsCount', { count: rows.length }).toUpperCase(), cx, 300);

    // Rows: emoji + label (muted) over the pick line.
    const padX = 86;
    const labelX = padX + 80;
    const maxPickW = W - labelX - padX;
    rows.forEach((row, i) => {
      const top = TOP + i * ROW_H;
      if (i > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padX, top);
        ctx.lineTo(W - padX, top);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = `54px ${PredictionShareService.EMOJI_FAMILY}`;
      ctx.fillText(row.emoji, padX, top + 86);

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = `700 26px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(row.label.toUpperCase(), labelX, top + 52);

      this.drawPickLine(ctx, row.parts, labelX, top + 100, maxPickW);
    });

    // Footer challenge (clear of the attribution band at H-130 / H-80).
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 42px ${PredictionShareService.SANS_FAMILY}`;
    ctx.fillText(this.transloco.translate('share.globalChallenge'), cx, H - 185);

    this.drawAttribution(ctx, W, H, cx);

    return await this.toBlob(canvas);
  }

  /**
   * Draws a pick (flag + label parts) left-aligned at (x, y), shrinking the font
   * so it never spills past `maxWidth`. Flags use a fixed advance because their
   * measured width is unreliable on WebKit.
   */
  private drawPickLine(
    ctx: CanvasRenderingContext2D, parts: GlobalSharePart[], x: number, y: number, maxWidth: number,
  ): void {
    const GAP = 14;
    const FLAG_ADV = 46;
    const widthAt = (px: number): number => {
      ctx.font = `800 ${px}px ${PredictionShareService.SANS_FAMILY}`;
      let w = 0;
      parts.forEach((p, i) => {
        if (p.flag) w += FLAG_ADV;
        w += ctx.measureText(p.label).width;
        if (i < parts.length - 1) w += GAP;
      });
      return w;
    };
    let px = 40;
    while (px > 26 && widthAt(px) > maxWidth) px -= 3;

    let cur = x;
    ctx.fillStyle = '#ffffff';
    parts.forEach((p) => {
      if (p.flag) {
        ctx.font = `${px + 4}px ${PredictionShareService.EMOJI_FAMILY}`;
        ctx.fillText(p.flag, cur, y);
        cur += FLAG_ADV;
      }
      ctx.font = `800 ${px}px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(p.label, cur, y);
      cur += ctx.measureText(p.label).width + GAP;
    });
  }

  // ---- canvas chrome (shared) ------------------------------------------------

  /** Brand navy gradient, gold ring frame and logo + SABIOS wordmark header. */
  private async drawChrome(ctx: CanvasRenderingContext2D, W: number, H: number, cx: number): Promise<void> {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b1d3a');
    bg.addColorStop(1, '#0e2a52');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(244, 201, 93, 0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    ctx.textAlign = 'center';

    // Header: logo badge + SABIOS wordmark, centered as a group. The logo is a
    // same-origin asset so the canvas is never tainted.
    const wordmark = 'SABIOS';
    const headerBaseline = 158;
    ctx.fillStyle = '#f4c95d';
    ctx.font = '800 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const logo = await this.loadLogo();
    if (logo) {
      const logoSize = 96;
      const gap = 22;
      const textW = ctx.measureText(wordmark).width;
      const groupW = logoSize + gap + textW;
      const startX = cx - groupW / 2;
      ctx.drawImage(logo, startX, headerBaseline - 22 - logoSize / 2, logoSize, logoSize);
      ctx.textAlign = 'left';
      ctx.fillText(wordmark, startX + logoSize + gap, headerBaseline);
      ctx.textAlign = 'center';
    } else {
      ctx.fillText(wordmark, cx, headerBaseline);
    }
  }

  /** Attribution band (the whole point: free advertising). */
  private drawAttribution(ctx: CanvasRenderingContext2D, W: number, H: number, cx: number): void {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4c95d';
    ctx.font = '800 42px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('sabiosporra.com', cx, H - 130);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '700 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('#SabiosPorra', cx, H - 80);
  }

  private toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('canvas toBlob returned null'))),
        'image/png',
      );
    });
  }

  /**
   * Sets `ctx.font` to the largest size ≤ `basePx` that keeps `text` within
   * `maxWidth` (down to a 26px floor). Keeps long team names / titles from
   * overflowing the card edges.
   */
  private setFittedFont(
    ctx: CanvasRenderingContext2D, text: string, weight: string, basePx: number, maxWidth: number,
  ): void {
    const family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    let px = basePx;
    do {
      ctx.font = `${weight} ${px}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) return;
      px -= 4;
    } while (px > 26);
  }

  // ---- helpers ---------------------------------------------------------------

  /**
   * Loads the app logo (same-origin asset → no canvas taint). Resolves null on
   * any failure so the card still renders with just the wordmark.
   */
  private loadLogo(): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = '/assets/icons/icon-512x512.png';
    });
  }

  /**
   * Draws text centered on its actual ink bounding box at (x, y). Needed for
   * flag emoji: their measured advance width is unreliable on WebKit, so
   * `textAlign:'center'` mis-centers them. Falls back to plain centering when
   * the bounding-box metrics aren't available.
   */
  private fillInkCentered(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
    const prev = ctx.textAlign;
    // Measure AND draw in the same ('left') alignment — measuring under a
    // different textAlign reports the bounding box relative to a different
    // origin, which previously shifted glyphs ~half their width to the right.
    ctx.textAlign = 'left';
    const m = ctx.measureText(text);
    const left = m.actualBoundingBoxLeft;
    const right = m.actualBoundingBoxRight;
    if (left != null && right != null) {
      // Ink spans [origin - left, origin + right]; centre it on x.
      ctx.fillText(text, x - (right - left) / 2, y);
    } else {
      // No ink metrics: fall back to advance-width centring.
      ctx.fillText(text, x - m.width / 2, y);
    }
    ctx.textAlign = prev;
  }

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
