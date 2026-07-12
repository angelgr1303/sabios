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

/** One row of the leaderboard summary card: a member's position + points. */
export interface LeaderboardSummaryRow {
  position: number;
  displayName: string;
  points: number;
}

/**
 * Everything the leaderboard summary card + caption need: the league name, the
 * scope label ("General" / "Jornada N") and the ranked rows. Built on demand
 * when the user taps "compartir clasificación" — never on every render.
 */
export interface LeaderboardSummaryCardData {
  leagueName: string;
  /** Scope shown under the title, e.g. "General" or "Jornada 5". */
  scopeLabel: string;
  rows: LeaderboardSummaryRow[];
}

/** One row of the predicted final table: a position + the team's name/code. */
export interface LeagueTableShareRow {
  position: number;
  /** Display name of the team (already localised by the caller). */
  name: string;
  /** Short code (e.g. "RMA") used as the crest fallback badge. */
  code?: string;
  /** Club crest URL. Drawn when it loads CORS-clean; otherwise the code badge
   *  is shown instead so the canvas is never tainted (toBlob always succeeds). */
  crestUrl?: string | null;
}

/**
 * Everything the league-table prediction card + caption need: the league name
 * and the user's full ordered table (1st → last). This is the user's own
 * PLATINUM `league_table` prediction, not the live standings. Built on demand
 * when the user taps "compartir" — never on every render.
 */
export interface LeagueTablePredictionCardData {
  leagueName: string;
  rows: LeagueTableShareRow[];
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

  /**
   * Same pipeline as {@link shareGlobalsSummary} but renders a league's full
   * standings (position · name · points) as one branded image. The card is the
   * growth hook the user wants to go viral at the start of a season — built on
   * demand here, never on every render.
   */
  public async shareLeaderboardSummary(data: LeaderboardSummaryCardData): Promise<void> {
    const blob = await this.renderLeaderboardSummaryCard(data);
    const caption = this.buildLeaderboardCaption(data);
    const fileName = 'sabios-clasificacion.png';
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

  /**
   * Same pipeline as {@link shareLeaderboardSummary} but renders the user's own
   * PLATINUM `league_table` prediction (their ordered final table, 1st → last)
   * as one branded image and opens the share sheet. On-demand only.
   */
  public async shareLeagueTablePrediction(data: LeagueTablePredictionCardData): Promise<void> {
    const blob = await this.renderLeagueTablePredictionCard(data);
    const caption = this.buildLeagueTableCaption(data);
    const fileName = 'sabios-clasificacion-predicha.png';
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

  /**
   * Caption for the standings card. Leads with the league name + the current
   * leader so the tweet reads well even before the image loads. Keeps the
   * hashtag BEFORE the URL (the URL must be the final token, or X opens its
   * hashtag picker instead of the drafted tweet).
   */
  private buildLeaderboardCaption(data: LeaderboardSummaryCardData): string {
    const leader = data.rows[0]?.displayName ?? '';
    return this.transloco.translate('share.captionLeaderboard', {
      league: data.leagueName,
      leader,
    });
  }

  /**
   * Caption for the predicted-table card. Same hashtag-before-URL rule as the
   * others (the URL must be the final token or X opens its hashtag picker).
   */
  private buildLeagueTableCaption(data: LeagueTablePredictionCardData): string {
    return this.transloco.translate('share.captionLeagueTable', {
      league: data.leagueName,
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

  // ---- leaderboard summary card ----------------------------------------------

  /**
   * Renders a league's standings as one branded list image: rank · name ·
   * points, with the top 3 tinted gold/silver/bronze. The canvas height grows
   * with the row count and is capped so a huge league still produces a sane
   * image (the overflow is summarised as "+N más"). Same navy/gold chrome as
   * the match + globals cards.
   */
  private async renderLeaderboardSummaryCard(data: LeaderboardSummaryCardData): Promise<Blob> {
    const W = PredictionShareService.SIZE;
    const ROW_H = 92;
    const TOP = 360;   // header + title + scope block
    const FOOT = 220;  // attribution band + breathing room
    // Cap the rendered rows so the image never gets absurdly tall; the rest is
    // summarised in a trailing "+N más" line.
    const MAX_ROWS = 15;
    const shown = data.rows.slice(0, MAX_ROWS);
    const overflow = data.rows.length - shown.length;
    const overflowH = overflow > 0 ? 70 : 0;
    const H = TOP + shown.length * ROW_H + overflowH + FOOT;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');

    const cx = W / 2;
    await this.drawChrome(ctx, W, H, cx);

    // Title (league) + scope (General / Jornada N), both centered and fitted.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4c95d';
    this.setFittedFont(ctx, data.leagueName.toUpperCase(), '800', 52, W - 160);
    ctx.fillText(data.leagueName.toUpperCase(), cx, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `700 28px ${PredictionShareService.SANS_FAMILY}`;
    ctx.fillText(data.scopeLabel.toUpperCase(), cx, 304);

    // Rows: "#pos  name ............ pts". Top 3 tinted; rest white.
    const padX = 86;
    const rankX = padX;
    const nameX = padX + 96;
    const ptsX = W - padX;
    const medal = ['#f4c95d', '#cbd5e1', '#cd7f32']; // gold / silver / bronze
    shown.forEach((row, i) => {
      const baseY = TOP + i * ROW_H;
      if (i > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padX, baseY);
        ctx.lineTo(W - padX, baseY);
        ctx.stroke();
      }
      const textY = baseY + 60;
      const tint = i < 3 ? medal[i] : '#ffffff';

      ctx.textAlign = 'left';
      ctx.fillStyle = tint;
      ctx.font = `800 42px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(`#${row.position}`, rankX, textY);

      // Name, clipped so it never overruns the points column.
      ctx.fillStyle = i < 3 ? tint : 'rgba(255,255,255,0.92)';
      const maxNameW = ptsX - nameX - 150;
      this.setFittedFont(ctx, row.displayName, '700', 40, maxNameW);
      ctx.fillText(this.clip(ctx, row.displayName, maxNameW), nameX, textY);

      // Points, right-aligned.
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f4c95d';
      ctx.font = `900 42px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(`${row.points}`, ptsX, textY);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = `700 24px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(' pts', ptsX, textY + 30);
    });

    if (overflow > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = `700 30px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(`+${overflow} más`, cx, TOP + shown.length * ROW_H + 48);
    }

    this.drawAttribution(ctx, W, H, cx);

    return await this.toBlob(canvas);
  }

  /**
   * Truncates `text` with an ellipsis so it fits within `maxWidth` under the
   * font currently set on `ctx`. Returns the text unchanged when it already
   * fits.
   */
  private clip(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
      cut = cut.slice(0, -1);
    }
    return `${cut}…`;
  }

  // ---- league-table prediction card ------------------------------------------

  /** Cache of crest URL → loaded, CORS-clean image (or null when it failed /
   *  tainted / timed out). Survives across shares within the session so a second
   *  share is instant and never re-hits the network. */
  private readonly crestCache = new Map<string, HTMLImageElement | null>();

  /**
   * Renders the user's predicted final table (1st → last) as one premium list
   * image. Each row shows a rank chip, the club crest (or a code badge fallback)
   * and the team name; the top 3 sit on gold/silver/bronze accents and the
   * relegation zone (bottom 3) carries a muted red rail.
   *
   * <p><b>Crests without tainting the canvas:</b> every crest is loaded with
   * {@code crossOrigin = 'anonymous'} BEFORE its {@code src} is set, with a
   * per-image timeout. A clean cross-origin load (server sent CORS headers) is
   * safe to {@code drawImage}; a server WITHOUT CORS headers fails the load
   * (onerror) rather than tainting — so {@code toBlob} can never break. Any crest
   * that fails / times out falls back to the team's code badge for that row.</p>
   */
  private async renderLeagueTablePredictionCard(data: LeagueTablePredictionCardData): Promise<Blob> {
    const W = PredictionShareService.SIZE;
    const ROW_H = 92;
    const TOP = 372;   // header + title + subtitle block
    const FOOT = 240;  // challenge line + attribution band
    const MAX_ROWS = 24;
    const shown = data.rows.slice(0, MAX_ROWS);
    const overflow = data.rows.length - shown.length;
    const overflowH = overflow > 0 ? 70 : 0;
    const H = TOP + shown.length * ROW_H + overflowH + FOOT;
    const total = data.rows.length;

    // Preload crests (cached, CORS-clean, per-image timeout) before drawing so
    // the card paints in one pass. Failures resolve to null → code-badge fallback.
    const crests = await this.loadCrests(shown.map((r) => r.crestUrl ?? null));

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');

    const cx = W / 2;
    await this.drawChrome(ctx, W, H, cx);

    // Title (league) + subtitle ("Mi clasificación final"), with a hairline rule.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4c95d';
    this.setFittedFont(ctx, data.leagueName.toUpperCase(), '800', 54, W - 160);
    ctx.fillText(data.leagueName.toUpperCase(), cx, 262);
    ctx.fillStyle = 'rgba(255,255,255,0.50)';
    ctx.font = `700 26px ${PredictionShareService.SANS_FAMILY}`;
    ctx.fillText(this.spacedCaps(this.transloco.translate('share.leagueTableSubtitle')), cx, 308);

    const padX = 80;
    // Centred gold divider under the subtitle.
    ctx.strokeStyle = 'rgba(244,201,93,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 80, 338);
    ctx.lineTo(cx + 80, 338);
    ctx.stroke();

    const medal = ['#f4c95d', '#cbd5e1', '#cd7f32'];           // gold / silver / bronze
    const medalSoft = ['rgba(244,201,93,0.12)', 'rgba(203,213,225,0.10)', 'rgba(205,127,50,0.12)'];
    const rankX = padX + 4;
    const crestX = padX + 78;
    const crestSize = 50;
    const nameX = crestX + crestSize + 26;
    const maxNameW = W - nameX - padX - 8;

    shown.forEach((row, i) => {
      const top = TOP + i * ROW_H;
      const midY = top + ROW_H / 2;
      const isRelegation = total >= 6 && row.position > total - 3;
      const isPodium = i < 3;

      // Zebra banding: subtle alternating fill for sustained readability.
      if (i % 2 === 1 && !isPodium) {
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(padX - 28, top + 6, W - 2 * (padX - 28), ROW_H - 12);
      }
      // Podium rows get a soft accent panel + a left accent rail.
      if (isPodium) {
        this.roundRect(ctx, padX - 28, top + 6, W - 2 * (padX - 28), ROW_H - 12, 16);
        ctx.fillStyle = medalSoft[i];
        ctx.fill();
        ctx.fillStyle = medal[i];
        this.roundRect(ctx, padX - 28, top + 14, 7, ROW_H - 28, 4);
        ctx.fill();
      }
      // Relegation rows get a thin muted-red left rail (no loud fill).
      if (isRelegation && !isPodium) {
        ctx.fillStyle = 'rgba(248,113,113,0.55)';
        this.roundRect(ctx, padX - 28, top + 18, 6, ROW_H - 36, 3);
        ctx.fill();
      }

      // Rank chip — circular for the podium (gold/silver/bronze), plain number otherwise.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isPodium) {
        ctx.beginPath();
        ctx.arc(rankX + 18, midY, 26, 0, Math.PI * 2);
        ctx.fillStyle = medal[i];
        ctx.fill();
        ctx.fillStyle = '#0b1d3a';
        ctx.font = `900 30px ${PredictionShareService.SANS_FAMILY}`;
        ctx.fillText(`${row.position}`, rankX + 18, midY + 1);
      } else {
        ctx.fillStyle = isRelegation ? 'rgba(248,113,113,0.95)' : 'rgba(255,255,255,0.45)';
        ctx.font = `800 32px ${PredictionShareService.SANS_FAMILY}`;
        ctx.fillText(`${row.position}`, rankX + 18, midY + 1);
      }

      // Crest (clean image) or a rounded code badge fallback.
      const img = row.crestUrl ? crests.get(row.crestUrl) : null;
      if (img) {
        // Fit within a square keeping aspect ratio, vertically centred.
        const ar = img.width / img.height || 1;
        let dw = crestSize;
        let dh = crestSize;
        if (ar > 1) dh = crestSize / ar; else dw = crestSize * ar;
        ctx.drawImage(img, crestX + (crestSize - dw) / 2, midY - dh / 2, dw, dh);
      } else {
        this.drawCodeBadge(ctx, row.code ?? '', crestX, midY - crestSize / 2, crestSize, isPodium ? medal[i] : null);
      }

      // Team name — heavier + brighter for the podium, regular white otherwise.
      ctx.textAlign = 'left';
      const nameColor = isPodium ? '#ffffff' : isRelegation ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.92)';
      ctx.fillStyle = nameColor;
      this.setFittedFont(ctx, row.name, isPodium ? '800' : '700', isPodium ? 40 : 37, maxNameW);
      ctx.fillText(this.clip(ctx, row.name, maxNameW), nameX, midY + 1);
    });

    ctx.textBaseline = 'alphabetic';

    if (overflow > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.50)';
      ctx.font = `700 30px ${PredictionShareService.SANS_FAMILY}`;
      ctx.fillText(`+${overflow} más`, cx, TOP + shown.length * ROW_H + 50);
    }

    // Footer challenge above the attribution band.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 42px ${PredictionShareService.SANS_FAMILY}`;
    ctx.fillText(this.transloco.translate('share.leagueTableChallenge'), cx, H - 190);

    this.drawAttribution(ctx, W, H, cx);

    return await this.toBlob(canvas);
  }

  /** UPPERCASES + letter-spaces a short label for a refined eyebrow look (canvas
   *  has no letter-spacing, so we interleave thin spaces). */
  private spacedCaps(text: string): string {
    return text.toUpperCase().split('').join(' ');
  }

  /** A rounded-rect path on {@code ctx} (no fill/stroke — caller decides). */
  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /** Fallback club badge: a rounded navy tile with the team code, used when a
   *  crest is missing or could not be loaded CORS-clean. */
  private drawCodeBadge(
    ctx: CanvasRenderingContext2D, code: string, x: number, y: number, size: number, accent: string | null,
  ): void {
    this.roundRect(ctx, x, y, size, size, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent ?? 'rgba(255,255,255,0.18)';
    ctx.stroke();
    const label = (code || '?').slice(0, 3).toUpperCase();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent ?? 'rgba(255,255,255,0.85)';
    let px = 22;
    do {
      ctx.font = `800 ${px}px ${PredictionShareService.SANS_FAMILY}`;
      if (ctx.measureText(label).width <= size - 10) break;
      px -= 2;
    } while (px > 12);
    ctx.fillText(label, x + size / 2, y + size / 2 + 1);
    ctx.restore();
  }

  /**
   * Loads the given crest URLs, returning a map of URL → CORS-clean image
   * (absent / null when a URL failed, tainted, or timed out). Distinct URLs are
   * fetched once; results are cached on {@link crestCache} for instant reshares.
   */
  private async loadCrests(urls: Array<string | null>): Promise<Map<string, HTMLImageElement | null>> {
    const distinct = Array.from(new Set(urls.filter((u): u is string => !!u)));
    await Promise.all(distinct.map(async (url) => {
      if (this.crestCache.has(url)) return;
      this.crestCache.set(url, await this.loadCrest(url));
    }));
    const out = new Map<string, HTMLImageElement | null>();
    for (const url of distinct) out.set(url, this.crestCache.get(url) ?? null);
    return out;
  }

  /**
   * Loads one crest with {@code crossOrigin = 'anonymous'} (set before {@code src}
   * so the request is CORS-aware) and a 4s timeout. Resolves the image only when
   * it is decoded AND non-degenerate; resolves null on error / timeout — a
   * missing CORS header surfaces as onerror, never as a silent taint.
   */
  private loadCrest(url: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const img = new Image();
      let settled = false;
      const done = (result: HTMLImageElement | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };
      const timer = setTimeout(() => done(null), 4000);
      img.crossOrigin = 'anonymous';
      img.onload = () => done(img.naturalWidth > 0 ? img : null);
      img.onerror = () => done(null);
      img.src = url;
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
