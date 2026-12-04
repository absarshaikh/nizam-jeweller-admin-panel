import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

const SESSION_KEY = 'nizam-admin-authenticated';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly isAuthenticated = signal(this.readSession());

  login(pin: string): boolean {
    const ok = pin === environment.adminPin;
    if (ok) {
      sessionStorage.setItem(SESSION_KEY, '1');
      this.isAuthenticated.set(true);
    }
    return ok;
  }

  logout(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.isAuthenticated.set(false);
  }

  private readSession(): boolean {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  }
}