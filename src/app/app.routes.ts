import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';

export const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent },
  { 
    path: 'pokemon/:id', 
    loadComponent: () => import('./features/pokemon-detail/pokemon-detail.component').then(m => m.PokemonDetailComponent) 
  },
  {
    path: 'battle',
    loadComponent: () => import('./features/battle/battle.component').then(m => m.BattleComponent)
  },
  {
    path: 'scan',
    loadComponent: () => import('./features/scan/scan.component').then(m => m.ScanComponent)
  },
  {
    path: 'counters',
    loadComponent: () => import('./features/counters/counters.component').then(m => m.CountersComponent)
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent)
  },
  { path: '**', redirectTo: '/home' }
];
