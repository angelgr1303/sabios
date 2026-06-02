import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from '@app/ui/seo/content-footer.component';
import { BLOG_POSTS } from './blog-posts';

/**
 * Public blog index: lists every article with a link to its full page.
 * Light, readable, ad-friendly layout (matches the other content pages).
 */
@Component({
  selector: 'app-blog-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Blog" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <div class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Blog del Mundial 2026 y las porras
        </h1>
        <p class="text-sabios-muted mb-6">
          Guías, análisis y consejos para vivir el Mundial 2026 y ganar tu porra entre amigos.
        </p>

        <div class="space-y-3">
          <a *ngFor="let post of posts"
             [routerLink]="['/blog', post.slug]"
             class="flex items-start gap-4 rounded-2xl bg-sabios-bg p-4 hover:bg-slate-100 transition-colors no-underline">
            <span class="shrink-0 w-11 h-11 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-2xl">{{ post.icon }}</span>
            <span class="min-w-0">
              <span class="block font-display font-bold text-sabios-primary text-base leading-snug">{{ post.title }}</span>
              <span class="block text-xs text-sabios-muted mt-1 line-clamp-2">{{ post.description }}</span>
              <span class="block text-[11px] text-sabios-muted mt-2">
                {{ post.dateLabel }} · {{ post.readingMin }} min de lectura
              </span>
            </span>
          </a>
        </div>

        <app-content-footer current="blog"></app-content-footer>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: #fff; }
    :host-context(.dark) ion-content { --background: #0f172a; }
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
    :host-context(.dark) .bg-sabios-bg { background-color: #1e293b; }
    :host-context(.dark) .hover\\:bg-slate-100:hover { background-color: #334155; }
    .line-clamp-2 {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  `],
})
export class BlogPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly posts = BLOG_POSTS;

  public ngOnInit(): void {
    this.title.setTitle('Blog del Mundial 2026 — Guías, análisis y porras | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Blog de Sabios: guías para organizar tu porra del Mundial 2026, análisis de los favoritos, ' +
        'estrategia de predicción e ideas de premios. Todo para vivir el Mundial con tu peña.',
    });
  }
}
