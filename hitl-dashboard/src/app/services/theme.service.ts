/**
 * ThemeService
 * Manages dark/light mode by toggling a 'dark' class on the <html> element.
 * Persists the user's preference to localStorage.
 */
import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  isDark = signal<boolean>(this.getInitialTheme());

  private getInitialTheme(): boolean {
    const stored = localStorage.getItem('hitl-theme');
    if (stored) return stored === 'dark';
    // Fall back to OS preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  toggle(): void {
    this.isDark.update(v => !v);
    this.applyTheme();
  }

  applyTheme(): void {
    const html = document.documentElement;
    if (this.isDark()) {
      html.classList.add('dark');
      localStorage.setItem('hitl-theme', 'dark');
    } else {
      html.classList.remove('dark');
      localStorage.setItem('hitl-theme', 'light');
    }
  }

  /** Call once on app init */
  init(): void {
    this.applyTheme();
  }
}
