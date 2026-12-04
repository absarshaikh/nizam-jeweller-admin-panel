import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  NIZAM_CATEGORIES,
  NizamCategoryId,
} from '../../core/constants/catalog-categories';
import {
  BulkImportResult,
  CatalogService,
} from '../../core/services/catalog.service';

@Component({
  selector: 'app-bulk-import',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './bulk-import.component.html',
  styleUrl: './bulk-import.component.scss',
})
export class BulkImportComponent {
  private readonly catalog = inject(CatalogService);

  readonly categories = NIZAM_CATEGORIES;

  docxFile = signal<File | null>(null);
  zipFile = signal<File | null>(null);
  folderFiles = signal<File[]>([]);
  category = signal<NizamCategoryId | ''>('');
  published = signal(true);
  updateOnly = signal(false);
  submitting = signal(false);
  message = signal<{ type: 'ok' | 'err'; text: string } | null>(null);
  result = signal<BulkImportResult | null>(null);

  onDocx(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.docxFile.set(input.files?.[0] ?? null);
    input.value = '';
  }

  onZip(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.zipFile.set(input.files?.[0] ?? null);
    this.folderFiles.set([]);
    input.value = '';
  }

  onFolder(event: Event): void {
    const input = event.target as HTMLInputElement;
    const list = input.files ? Array.from(input.files) : [];
    this.folderFiles.set(list);
    this.zipFile.set(null);
    input.value = '';
  }

  clearFolder(): void {
    this.folderFiles.set([]);
  }

  submit(): void {
    this.message.set(null);
    this.result.set(null);

    const docx = this.docxFile();
    if (!docx) {
      this.message.set({ type: 'err', text: 'Choose a Word (.docx) file with product details.' });
      return;
    }

    const zip = this.zipFile();
    const folder = this.folderFiles();
    if (!zip && !folder.length) {
      this.message.set({
        type: 'err',
        text: 'Upload a .zip of SKU folders or pick a folder of images.',
      });
      return;
    }

    const form = new FormData();
    form.append('docx', docx);
    if (zip) {
      form.append('archive', zip);
    } else {
      for (const file of folder) {
        const rel =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        form.append('images', file, rel.replace(/\\/g, '/'));
      }
    }
    if (this.category()) {
      form.append('category', this.category());
    }
    form.append('published', String(this.published()));
    form.append('mode', this.updateOnly() ? 'update' : 'upsert');

    this.submitting.set(true);
    this.catalog.bulkImport(form).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.result.set(res);
        this.message.set({
          type: 'ok',
          text: `Done: ${res.created} created, ${res.updated} updated, ${res.skipped.length} skipped.`,
        });
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const apiError =
          typeof err === 'object' && err && 'error' in err
            ? (err as { error?: { error?: string } }).error?.error
            : undefined;
        this.message.set({
          type: 'err',
          text: apiError || (err instanceof Error ? err.message : 'Bulk import failed.'),
        });
      },
    });
  }
}