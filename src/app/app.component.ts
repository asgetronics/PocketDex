import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService, AppLang } from './core/services/language.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive,
    MatToolbarModule, MatButtonModule, MatIconModule, MatMenuModule,
    TranslatePipe
  ],
  template: `
    <mat-toolbar color="primary" class="mb-4 shadow-sm">
      <button mat-icon-button routerLink="/">
        <mat-icon>catching_pokemon</mat-icon>
      </button>
      <span class="ms-2 fs-5 fw-bold">PocketDex</span>
      <span class="spacer"></span>
      <a mat-button routerLink="/home" routerLinkActive="active-link">{{ 'nav.home' | translate }}</a>
      <a mat-button routerLink="/battle" routerLinkActive="active-link">{{ 'nav.battle' | translate }}</a>
      <a mat-button routerLink="/scan" routerLinkActive="active-link">{{ 'nav.scan' | translate }}</a>
      <a mat-button routerLink="/counters" routerLinkActive="active-link">{{ 'nav.counters' | translate }}</a>
      <a mat-icon-button routerLink="/settings" routerLinkActive="active-link" [attr.aria-label]="'nav.settings' | translate">
        <mat-icon>settings</mat-icon>
      </a>
      <button mat-button [matMenuTriggerFor]="langMenu" [attr.aria-label]="'nav.language' | translate">
        <mat-icon>language</mat-icon>
        <span class="ms-1">{{ lang.current().toUpperCase() }}</span>
      </button>
      <mat-menu #langMenu="matMenu">
        @for (l of lang.supported; track l) {
          <button mat-menu-item (click)="setLang(l)" [class.active-lang]="lang.current() === l">
            {{ 'lang.' + l | translate }}
          </button>
        }
      </mat-menu>
    </mat-toolbar>

    <main class="content">
      <router-outlet></router-outlet>
    </main>

    <footer class="text-center py-4 mt-5 text-muted bg-light border-top">
      <small>{{ 'footer.copyright' | translate }}</small>
    </footer>
  `,
  styles: [`
    .spacer {
      flex: 1 1 auto;
    }
    .active-link {
      background: rgba(255, 255, 255, 0.1);
    }
    .active-lang {
      font-weight: 600;
    }
    .content {
      min-height: 80vh;
    }
  `]
})
export class AppComponent {
  protected readonly lang = inject(LanguageService);

  constructor() {
    this.lang.init();
  }

  protected setLang(l: AppLang): void {
    this.lang.use(l);
  }
}
