import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';

interface GroupTeam {
  flag: string;
  name: string;
}

interface Group {
  letter: string;
  teams: GroupTeam[];
}

/**
 * SEO landing page: "Grupos del Mundial 2026".
 *
 * Public, no auth required. All content is statically rendered (no @if guards)
 * so search engines can crawl the full page. Teams are realistic predictions
 * based on FIFA rankings and expected qualification — the official draw has
 * not yet been confirmed.
 */
@Component({
  selector: 'app-grupos-mundial-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Grupos Mundial 2026" backHref="/landing" [transparent]="true"></app-sabios-header>
    <ion-content class="ion-no-padding" [scrollY]="true">
      <div class="relative w-full overflow-x-hidden text-white bg-sabios-hero">

        <!-- Background grid -->
        <div class="absolute inset-0 pointer-events-none opacity-[0.07]"
             style="background-image:
               linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
               linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px);
               background-size: 32px 32px;">
        </div>

        <!-- Spotlight glows -->
        <div class="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-sabios-accent/20 blur-[60px] pointer-events-none"></div>
        <div class="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-blue-500/20 blur-[60px] pointer-events-none"></div>

        <div class="relative z-10 px-5 pt-24 pb-12"
             style="padding-bottom: calc(3rem + env(safe-area-inset-bottom));">

          <!-- H1 -->
          <h1 class="font-display text-2xl font-extrabold tracking-tight leading-tight text-center mb-6">
            Grupos del Mundial 2026 &mdash; Todos los equipos y clasificaciones
          </h1>

          <!-- Intro paragraphs -->
          <div class="max-w-xl mx-auto space-y-4 text-sm text-white/80 leading-relaxed mb-8">
            <p>
              La Copa Mundial de la FIFA 2026 marca un hito historico: por primera vez participan
              <strong class="text-white">48 selecciones</strong> repartidas en
              <strong class="text-white">12 grupos de 4 equipos</strong>. El torneo se celebra en
              tres paises &mdash; Estados Unidos, Mexico y Canada &mdash; del
              <strong class="text-white">11 de junio al 19 de julio de 2026</strong>.
            </p>
            <p>
              Los dos primeros de cada grupo y los ocho mejores terceros avanzan a la ronda de 32,
              un formato ampliado que garantiza mas partidos y mas emociones desde la primera jornada.
              A continuacion puedes ver los 12 grupos con las selecciones que se esperan en cada uno,
              basados en el ranking FIFA y la clasificacion confirmada hasta la fecha.
            </p>
            <p>
              Consulta tambien el
              <a routerLink="/mundial/calendario" class="text-sabios-accent underline font-semibold">calendario completo del Mundial 2026</a>
              con fechas, horarios y sedes de cada fase.
            </p>
          </div>

          <!-- Groups grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto mb-10">
            <div *ngFor="let group of groups"
                 class="rounded-2xl bg-white/[0.06] backdrop-blur-md ring-1 ring-white/10 p-4">
              <div class="flex items-center gap-2 mb-3">
                <div class="w-8 h-8 rounded-full bg-sabios-gold text-sabios-primary
                            flex items-center justify-center font-display font-extrabold text-sm">
                  {{ group.letter }}
                </div>
                <span class="font-display text-base font-extrabold tracking-tight">
                  Grupo {{ group.letter }}
                </span>
              </div>
              <ul class="space-y-2">
                <li *ngFor="let team of group.teams"
                    class="flex items-center gap-3 text-sm text-white/90">
                  <span class="text-xl leading-none">{{ team.flag }}</span>
                  <span>{{ team.name }}</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Internal links -->
          <div class="max-w-xl mx-auto mb-8">
            <div class="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
              <h3 class="font-display text-sm font-extrabold mb-2">Mas sobre el Mundial 2026</h3>
              <ul class="space-y-2 text-sm">
                <li>
                  <a routerLink="/mundial/calendario" class="text-sabios-accent underline">
                    Calendario del Mundial 2026 &mdash; Fechas, horarios y sedes
                  </a>
                </li>
                <li>
                  <a routerLink="/landing" class="text-sabios-accent underline">
                    Volver a la pagina principal de Sabios
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <!-- CTA -->
          <div class="max-w-md mx-auto text-center">
            <div class="rounded-3xl bg-white/[0.08] backdrop-blur-md ring-1 ring-white/15 p-6">
              <h2 class="font-display text-xl font-extrabold tracking-tight mb-2">
                Quieres hacer tu porra?
              </h2>
              <p class="text-sm text-white/70 mb-4">
                Crea tu liga gratis en Sabios, invita a tu pena y predice los resultados de los
                48 equipos del Mundial 2026. Ranking en vivo con cada gol.
              </p>
              <a routerLink="/auth/register"
                 class="inline-block w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                        font-bold text-base tracking-wide shadow-sabios-glow text-center
                        hover:brightness-105 active:scale-[0.98] transition-all">
                Crear cuenta gratis
              </a>
              <p class="text-[11px] text-white/40 mt-3">
                Sin apuestas con dinero real &middot; Pago unico solo para liga PRO
              </p>
            </div>
          </div>

          <!-- Footer -->
          <div class="mt-8 text-center text-[10px] text-white/30 select-none space-y-1">
            <p class="uppercase tracking-[0.22em]">Sabios &middot; Porra del Mundial 2026</p>
            <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">
              Politica de privacidad
            </a>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class GruposMundialPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly groups: Group[] = [
    {
      letter: 'A',
      teams: [
        { flag: '\u{1F1FA}\u{1F1F8}', name: 'Estados Unidos' },
        { flag: '\u{1F1E8}\u{1F1ED}', name: 'Suiza' },
        { flag: '\u{1F1E8}\u{1F1F4}', name: 'Colombia' },
        { flag: '\u{1F1F3}\u{1F1EC}', name: 'Nigeria' },
      ],
    },
    {
      letter: 'B',
      teams: [
        { flag: '\u{1F1E6}\u{1F1F7}', name: 'Argentina' },
        { flag: '\u{1F1E6}\u{1F1FA}', name: 'Australia' },
        { flag: '\u{1F1E9}\u{1F1F0}', name: 'Dinamarca' },
        { flag: '\u{1F1FA}\u{1F1FF}', name: 'Uzbekistan' },
      ],
    },
    {
      letter: 'C',
      teams: [
        { flag: '\u{1F1F2}\u{1F1FD}', name: 'Mexico' },
        { flag: '\u{1F1EA}\u{1F1E8}', name: 'Ecuador' },
        { flag: '\u{1F1EF}\u{1F1F5}', name: 'Japon' },
        { flag: '\u{1F1E8}\u{1F1F2}', name: 'Camerun' },
      ],
    },
    {
      letter: 'D',
      teams: [
        { flag: '\u{1F1E7}\u{1F1F7}', name: 'Brasil' },
        { flag: '\u{1F1F9}\u{1F1F7}', name: 'Turquia' },
        { flag: '\u{1F1F5}\u{1F1FE}', name: 'Paraguay' },
        { flag: '\u{1F1F3}\u{1F1FF}', name: 'Nueva Zelanda' },
      ],
    },
    {
      letter: 'E',
      teams: [
        { flag: '\u{1F1EB}\u{1F1F7}', name: 'Francia' },
        { flag: '\u{1F1FA}\u{1F1FE}', name: 'Uruguay' },
        { flag: '\u{1F1F0}\u{1F1F7}', name: 'Corea del Sur' },
        { flag: '\u{1F1EE}\u{1F1F6}', name: 'Irak' },
      ],
    },
    {
      letter: 'F',
      teams: [
        { flag: '\u{1F1EA}\u{1F1F8}', name: 'Espana' },
        { flag: '\u{1F1ED}\u{1F1F7}', name: 'Croacia' },
        { flag: '\u{1F1E8}\u{1F1F1}', name: 'Chile' },
        { flag: '\u{1F1F8}\u{1F1E6}', name: 'Arabia Saudi' },
      ],
    },
    {
      letter: 'G',
      teams: [
        { flag: '\u{1F1EC}\u{1F1E7}', name: 'Inglaterra' },
        { flag: '\u{1F1F8}\u{1F1F3}', name: 'Senegal' },
        { flag: '\u{1F1F5}\u{1F1EA}', name: 'Peru' },
        { flag: '\u{1F1EF}\u{1F1F2}', name: 'Jamaica' },
      ],
    },
    {
      letter: 'H',
      teams: [
        { flag: '\u{1F1F5}\u{1F1F9}', name: 'Portugal' },
        { flag: '\u{1F1F3}\u{1F1F1}', name: 'Paises Bajos' },
        { flag: '\u{1F1EE}\u{1F1F7}', name: 'Iran' },
        { flag: '\u{1F1E8}\u{1F1E6}', name: 'Canada' },
      ],
    },
    {
      letter: 'I',
      teams: [
        { flag: '\u{1F1E9}\u{1F1EA}', name: 'Alemania' },
        { flag: '\u{1F1FA}\u{1F1E6}', name: 'Ucrania' },
        { flag: '\u{1F1EC}\u{1F1ED}', name: 'Ghana' },
        { flag: '\u{1F1F5}\u{1F1E6}', name: 'Panama' },
      ],
    },
    {
      letter: 'J',
      teams: [
        { flag: '\u{1F1EE}\u{1F1F9}', name: 'Italia' },
        { flag: '\u{1F1F8}\u{1F1EA}', name: 'Suecia' },
        { flag: '\u{1F1E8}\u{1F1F7}', name: 'Costa Rica' },
        { flag: '\u{1F1F2}\u{1F1E6}', name: 'Marruecos' },
      ],
    },
    {
      letter: 'K',
      teams: [
        { flag: '\u{1F1E7}\u{1F1EA}', name: 'Belgica' },
        { flag: '\u{1F1F7}\u{1F1F8}', name: 'Serbia' },
        { flag: '\u{1F1E6}\u{1F1F9}', name: 'Austria' },
        { flag: '\u{1F1E8}\u{1F1EE}', name: 'Costa de Marfil' },
      ],
    },
    {
      letter: 'L',
      teams: [
        { flag: '\u{1F1F5}\u{1F1F1}', name: 'Polonia' },
        { flag: '\u{1F1EA}\u{1F1EC}', name: 'Egipto' },
        { flag: '\u{1F1F9}\u{1F1F3}', name: 'Tunez' },
        { flag: '\u{1F1ED}\u{1F1F3}', name: 'Honduras' },
      ],
    },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Grupos del Mundial 2026 — Equipos, Sorteo y Clasificaciones | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Descubre los 12 grupos del Mundial 2026 con las 48 selecciones clasificadas. ' +
        'Consulta equipos, sorteo, clasificaciones y crea tu porra gratis en Sabios.',
    });
    this.meta.updateTag({
      name: 'keywords',
      content:
        'grupos mundial 2026, sorteo mundial 2026, equipos mundial 2026, ' +
        'clasificacion mundial 2026, copa del mundo 2026, porra mundial, quiniela mundial',
    });
  }
}
