import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  pin = '';
  error = signal('');

  submit(): void {
    this.error.set('');
    if (!this.pin.trim()) {
      this.error.set('Enter your admin PIN.');
      return;
    }
    if (this.auth.login(this.pin)) {
      void this.router.navigate(['/admin']);
      return;
    }
    this.error.set('Invalid PIN. Try again.');
    this.pin = '';
  }
}