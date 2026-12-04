import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-shell.component.html',
  styleUrl: './admin-shell.component.scss',
})
export class AdminShellComponent {
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly items = inject(CatalogService).items;
  readonly apiBaseUrl = environment.apiBaseUrl;
  readonly apiConnected = Boolean(environment.apiBaseUrl);

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}