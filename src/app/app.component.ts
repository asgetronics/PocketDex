import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule],
  template: `
    <mat-toolbar color="primary" class="mb-4 shadow-sm">
      <button mat-icon-button routerLink="/">
        <mat-icon>catching_pokemon</mat-icon>
      </button>
      <span class="ms-2 fs-5 fw-bold">Pokédex</span>
      <span class="spacer"></span>
      <a mat-button routerLink="/home" routerLinkActive="active-link">Inicio</a>
      <a mat-button routerLink="/battle" routerLinkActive="active-link">Batalla</a>
      <a mat-button routerLink="/scan" routerLinkActive="active-link">Escanear</a>
      <a mat-icon-button routerLink="/settings" routerLinkActive="active-link" aria-label="Ajustes">
        <mat-icon>settings</mat-icon>
      </a>
    </mat-toolbar>

    <main class="content">
      <router-outlet></router-outlet>
    </main>

    <footer class="text-center py-4 mt-5 text-muted bg-light border-top">
      <small>Pokédex App &copy; 2024</small>
    </footer>
  `,
  styles: [`
    .spacer {
      flex: 1 1 auto;
    }
    .active-link {
      background: rgba(255, 255, 255, 0.1);
    }
    .content {
      min-height: 80vh;
    }
  `]
})
export class AppComponent {
  title = 'pokedex-app';
}
