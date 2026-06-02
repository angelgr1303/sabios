import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { Router } from '@domain/ionic/router';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from '@app/ui/seo/content-footer.component';
import { BlogPost, findPost } from './blog-posts';

/**
 * Public blog article page. Resolves the post from the :slug route param,
 * renders its HTML body, and sets per-article title/description. Unknown slugs
 * fall back to the blog index.
 */
@Component({
  selector: 'app-blog-post-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Blog" backHref="/blog" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article *ngIf="post" class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <p class="text-[11px] text-sabios-muted uppercase tracking-wide mb-2">
          <a routerLink="/blog" class="text-sabios-accent">Blog</a>
          · {{ post.dateLabel }} · {{ post.readingMin }} min
        </p>

        <h1 class="font-display text-2xl font-extrabold mb-4 leading-tight">{{ post.title }}</h1>

        <div class="blog-body" [innerHTML]="post.body" (click)="onContentClick($event)"></div>

        <app-content-footer current="blog"></app-content-footer>
      </article>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: #fff; }
    :host-context(.dark) ion-content { --background: #0f172a; }
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
    :host-context(.dark) .bg-sabios-bg { background-color: #1e293b; }
    /* Typographic styling for the innerHTML article body. */
    .blog-body h2 {
      font-family: var(--sabios-font-display, inherit);
      font-weight: 800;
      font-size: 1.125rem;
      margin: 1.75rem 0 0.5rem;
    }
    .blog-body p { margin-bottom: 1rem; }
    .blog-body ul { list-style: disc; padding-left: 1.25rem; margin-bottom: 1rem; }
    .blog-body li { margin-bottom: 0.5rem; }
    .blog-body a { color: var(--sabios-accent, #f4c95d); text-decoration: underline; }
  `],
})
export class BlogPostPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  public post?: BlogPost;

  public ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    this.post = findPost(slug);

    if (!this.post) {
      void this.router.navigateByUrl('/blog');
      return;
    }

    this.title.setTitle(`${this.post.title} | Sabios`);
    this.meta.updateTag({ name: 'description', content: this.post.description });
  }

  /**
   * Body links are injected via [innerHTML], so routerLink can't bind — they
   * render as plain <a href="/…">. Intercept internal clicks for SPA routing;
   * external/mailto links fall through to the browser.
   */
  public onContentClick(event: MouseEvent): void {
    const anchor = (event.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (href && href.startsWith('/')) {
      event.preventDefault();
      void this.router.navigateByUrl(href);
    }
  }
}
