import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

interface ContentLink {
  slug: string;
  href: string;
  icon: string;
  title: string;
  subtitle: string;
}

/**
 * Shared "seguir leyendo" + CTA block rendered at the bottom of every public
 * content page (guía, reglas, FAQ, Mundial 2026, grupos, calendario).
 *
 * Purpose: give crawlers (and humans) a complete, statically-rendered set of
 * internal links so no content page is a dead end, plus a single register CTA.
 * Pass `current` (the page slug) to omit the self-link.
 *
 * All anchors are plain `routerLink` so the full text is present in the DOM
 * without waiting on i18n — same approach as the about/contact pages.
 */
@Component({
  selector: 'app-content-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="mt-10" aria-label="Más contenido del Mundial 2026">
      <h2 class="font-display text-lg font-bold mb-3">Seguir leyendo</h2>
      <div class="space-y-2">
        <a *ngFor="let l of visibleLinks"
           [routerLink]="l.href"
           class="flex items-center gap-3 rounded-2xl bg-sabios-bg p-4 hover:bg-slate-100 transition-colors no-underline">
          <span class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">{{ l.icon }}</span>
          <span>
            <span class="block font-bold text-sabios-primary text-sm">{{ l.title }}</span>
            <span class="block text-xs text-sabios-muted mt-0.5">{{ l.subtitle }}</span>
          </span>
        </a>
      </div>
    </nav>

    <div class="mt-8 p-6 rounded-3xl bg-sabios-hero text-center text-white">
      <h2 class="font-display text-xl font-extrabold tracking-tight mb-2">
        Crea tu porra del Mundial 2026
      </h2>
      <p class="text-sm text-white/75 mb-4">
        Monta tu liga gratis, invita a tu peña y compite prediciendo los partidos.
        Ranking en vivo con cada gol. Sin apuestas con dinero real.
      </p>
      <a routerLink="/auth/register"
         class="inline-block w-full max-w-xs py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                font-bold text-base tracking-wide shadow-sabios-glow text-center no-underline
                hover:brightness-105 active:scale-[0.98] transition-all">
        Crear cuenta gratis
      </a>
    </div>
  `,
  styles: [`
    /* Dark-mode: Tailwind dark: variant doesn't work inside Angular component
       styles, so use :host-context(.dark). The "Seguir leyendo" heading has no
       explicit color and inherits the (now light) page color automatically. */
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
    :host-context(.dark) .bg-sabios-bg { background-color: #1e293b; }
    :host-context(.dark) .hover\\:bg-slate-100:hover { background-color: #334155; }
  `],
})
export class ContentFooterComponent {
  /** Slug of the current page, omitted from the link list. */
  @Input() public current = '';

  private readonly links: ContentLink[] = [
    {
      slug: 'como-jugar',
      href: '/como-jugar',
      icon: '🎯',
      title: 'Cómo jugar a la porra del Mundial',
      subtitle: 'Guía paso a paso: crear liga, invitar y predecir',
    },
    {
      slug: 'reglas-puntuacion',
      href: '/reglas-puntuacion',
      icon: '🏆',
      title: 'Reglas y sistema de puntuación',
      subtitle: 'Cuántos puntos vale cada acierto, joker y bonus',
    },
    {
      slug: 'mundial-2026',
      href: '/mundial-2026',
      icon: '🌎',
      title: 'Mundial 2026: formato, sedes y fechas',
      subtitle: '48 selecciones, 12 grupos, 104 partidos',
    },
    {
      slug: 'grupos',
      href: '/mundial/grupos',
      icon: '🌍',
      title: 'Grupos del Mundial 2026',
      subtitle: 'Los 12 grupos con las 48 selecciones',
    },
    {
      slug: 'calendario',
      href: '/mundial/calendario',
      icon: '📅',
      title: 'Calendario del Mundial 2026',
      subtitle: 'Fechas, fases y sedes de cada partido',
    },
    {
      slug: 'faq',
      href: '/preguntas-frecuentes',
      icon: '❓',
      title: 'Preguntas frecuentes',
      subtitle: 'Pagos, tiers, privacidad y juego limpio',
    },
    {
      slug: 'blog',
      href: '/blog',
      icon: '📰',
      title: 'Blog del Mundial 2026',
      subtitle: 'Guías, análisis de favoritos y estrategia',
    },
  ];

  public get visibleLinks(): ContentLink[] {
    return this.links.filter((l) => l.slug !== this.current);
  }
}
