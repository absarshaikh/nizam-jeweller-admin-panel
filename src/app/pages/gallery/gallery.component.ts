import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  NIZAM_CATEGORIES,
  NizamCategoryId,
  categoryLabel,
} from '../../core/constants/catalog-categories';
import { CatalogService } from '../../core/services/catalog.service';

type StatusFilter = 'all' | 'published' | 'disabled';

@Component({
  selector: 'app-gallery',
  standalone: true,
  imports: [FormsModule, DatePipe, CurrencyPipe, RouterLink],
  templateUrl: './gallery.component.html',
  styleUrl: './gallery.component.scss',
})
export class GalleryComponent {
  private readonly catalog = inject(CatalogService);

  readonly categories = NIZAM_CATEGORIES;
  readonly allItems = this.catalog.items;
  filterCategory = signal<NizamCategoryId | 'all'>('all');
  searchQuery = signal('');
  statusFilter = signal<StatusFilter>('all');

  readonly items = computed(() => {
    const cat = this.filterCategory();
    const q = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    let list = this.allItems();

    if (cat !== 'all') {
      list = list.filter((item) => item.category === cat);
    }

    if (status === 'published') {
      list = list.filter((item) => item.published);
    } else if (status === 'disabled') {
      list = list.filter((item) => !item.published);
    }

    if (q) {
      list = list.filter((item) => {
        const haystack = [
          item.name,
          item.sku,
          item.shortDescription,
          item.description,
          categoryLabel(item.category),
          item.metal,
          item.purity,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    return list;
  });

  deleteId = signal<string | null>(null);
  toggleId = signal<string | null>(null);
  actionError = signal<string | null>(null);

  label(cat: NizamCategoryId | ''): string {
    return categoryLabel(cat);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  remove(id: string): void {
    if (!confirm('Remove this product from the catalogue?')) {
      return;
    }
    this.actionError.set(null);
    this.deleteId.set(id);
    this.catalog.delete(id).subscribe({
      complete: () => this.deleteId.set(null),
      error: () => {
        this.deleteId.set(null);
        this.actionError.set('Could not delete this product.');
      },
    });
  }

  togglePublished(id: string, published: boolean): void {
    this.actionError.set(null);
    this.toggleId.set(id);
    this.catalog.setPublished(id, published).subscribe({
      complete: () => this.toggleId.set(null),
      error: () => {
        this.toggleId.set(null);
        this.actionError.set('Could not update visibility.');
      },
    });
  }
}