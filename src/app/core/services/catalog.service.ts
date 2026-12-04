import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, forkJoin, map, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NizamCategoryId } from '../constants/catalog-categories';
import {
  PRODUCT_METAL_KEYS,
  PRODUCT_VIEW_ANGLES,
  ProductMetalKey,
  ProductViewAngle,
  ProductViewFilesMap,
  ProductViewsByMetal,
  viewFormField,
} from '../constants/product-views';
import {
  CatalogItem,
  CatalogItemInput,
} from '../models/catalog-item.model';

export interface BulkImportRow {
  sku: string;
  id: string;
  name: string;
  action: 'created' | 'updated';
}

export interface BulkImportResult {
  imported: BulkImportRow[];
  skipped: Array<{ sku: string; reason: string }>;
  created: number;
  updated: number;
}

const STORAGE_KEY = 'nizam-jewellers-catalog';
const LEGACY_STORAGE_KEY = 'nizam-jewellers-images';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly useApi = Boolean(environment.apiBaseUrl);

  private apiHeaders(): { headers: HttpHeaders } {
    return {
      headers: new HttpHeaders({ 'x-admin-pin': environment.adminPin }),
    };
  }

  readonly items = signal<CatalogItem[]>(this.loadLocal());

  constructor() {
    if (this.useApi) {
      this.refreshFromApi().subscribe({ error: () => undefined });
    }
  }

  skuExists(sku: string, excludeId?: string): boolean {
    const normalized = sku.trim().toLowerCase();
    return this.items().some(
      (item) =>
        item.sku.trim().toLowerCase() === normalized && item.id !== excludeId
    );
  }

  create(
    input: CatalogItemInput,
    viewFiles: ProductViewFilesMap,
    extraImages: File[] = []
  ): Observable<CatalogItem> {
    this.validateViewFiles(viewFiles, true);
    extraImages.forEach((f) => this.validateFile(f));

    if (this.skuExists(input.sku)) {
      return throwError(() => new Error(`SKU "${input.sku}" is already in use.`));
    }

    if (this.useApi) {
      const form = this.buildForm(input, viewFiles, extraImages);
      return this.http
        .post<CatalogItem>(`${environment.apiBaseUrl}/catalog`, form, this.apiHeaders())
        .pipe(tap((item) => this.items.update((list) => [item, ...list])));
    }

    return this.viewsMapToDataUrls(viewFiles).pipe(
      map((views) => {
        const pres = views.gold?.pres!;
        const item: CatalogItem = {
          id: crypto.randomUUID(),
          ...input,
          name: input.name.trim(),
          sku: input.sku.trim(),
          imageUrl: pres,
          views,
          additionalImages: [],
          fileName: viewFiles.gold.pres!.name,
          mimeType: viewFiles.gold.pres!.type,
          uploadedAt: new Date().toISOString(),
        };
        this.items.update((list) => {
          const next = [item, ...list];
          this.saveLocal(next);
          return next;
        });
        return item;
      })
    );
  }

  findLocal(id: string): CatalogItem | undefined {
    return this.items().find((item) => item.id === id);
  }

  update(
    id: string,
    input: CatalogItemInput,
    viewFiles: ProductViewFilesMap,
    extraImages: File[] = []
  ): Observable<CatalogItem> {
    this.forEachViewFile(viewFiles, (file) => this.validateFile(file));
    extraImages.forEach((f) => this.validateFile(f));

    if (this.skuExists(input.sku, id)) {
      return throwError(() => new Error(`SKU "${input.sku}" is already in use.`));
    }

    if (this.useApi) {
      const form = this.buildForm(input, viewFiles, extraImages);
      return this.http
        .put<CatalogItem>(`${environment.apiBaseUrl}/catalog/${id}`, form, this.apiHeaders())
        .pipe(
          tap((item) =>
            this.items.update((list) => list.map((row) => (row.id === id ? item : row)))
          )
        );
    }

    const existing = this.findLocal(id);
    if (!existing) {
      return throwError(() => new Error('Product not found.'));
    }

    const pending = this.listPendingUploads(viewFiles);
    if (!pending.length) {
      return of(this.mergeViewsIntoItem(existing, input, {}));
    }

    return forkJoin(
      pending.map(({ metal, angle, file }) =>
        this.fileToDataUrl(file).pipe(map((url) => ({ metal, angle, url })))
      )
    ).pipe(
      map((uploads) => {
        const patch: ProductViewsByMetal = {};
        for (const { metal, angle, url } of uploads) {
          patch[metal] = { ...(patch[metal] ?? existing.views?.[metal]), [angle]: url };
        }
        return this.mergeViewsIntoItem(existing, input, patch);
      })
    );
  }

  setPublished(id: string, published: boolean): Observable<CatalogItem> {
    if (this.useApi) {
      return this.http
        .patch<CatalogItem>(
          `${environment.apiBaseUrl}/catalog/${id}`,
          { published },
          this.apiHeaders()
        )
        .pipe(
          tap((item) =>
            this.items.update((list) => list.map((row) => (row.id === id ? item : row)))
          )
        );
    }

    const existing = this.findLocal(id);
    if (!existing) {
      return throwError(() => new Error('Product not found.'));
    }
    const item = { ...existing, published };
    this.items.update((list) => {
      const next = list.map((row) => (row.id === id ? item : row));
      this.saveLocal(next);
      return next;
    });
    return of(item);
  }

  delete(id: string): Observable<void> {
    if (this.useApi) {
      return this.http.delete<void>(`${environment.apiBaseUrl}/catalog/${id}`, this.apiHeaders()).pipe(
        tap(() => this.items.update((list) => list.filter((item) => item.id !== id)))
      );
    }

    this.items.update((list) => {
      const next = list.filter((item) => item.id !== id);
      this.saveLocal(next);
      return next;
    });
    return of(undefined);
  }

  bulkImport(formData: FormData): Observable<BulkImportResult> {
    if (!this.useApi) {
      return throwError(
        () => new Error('Bulk import requires apiBaseUrl in environment.')
      );
    }
    return this.http
      .post<BulkImportResult>(`${environment.apiBaseUrl}/catalog/bulk`, formData, {
        ...this.apiHeaders(),
      })
      .pipe(
        tap(() => {
          this.refreshFromApi().subscribe({ error: () => undefined });
        })
      );
  }

  refreshFromApi(): Observable<CatalogItem[]> {
    if (!this.useApi) {
      return of(this.items());
    }
    return this.http.get<CatalogItem[]>(`${environment.apiBaseUrl}/catalog`, this.apiHeaders()).pipe(
      tap((list) => this.items.set(list))
    );
  }

  private mergeViewsIntoItem(
    existing: CatalogItem,
    input: CatalogItemInput,
    patch: ProductViewsByMetal
  ): CatalogItem {
    const views: ProductViewsByMetal = { ...(existing.views ?? {}) };
    for (const metal of PRODUCT_METAL_KEYS) {
      if (patch[metal]) {
        views[metal] = { ...(views[metal] ?? {}), ...patch[metal] };
      }
    }
    const imageUrl = views.gold?.pres ?? existing.imageUrl;
    const item: CatalogItem = {
      ...existing,
      ...input,
      name: input.name.trim(),
      sku: input.sku.trim(),
      imageUrl,
      views,
      additionalImages: existing.additionalImages,
      uploadedAt: existing.uploadedAt,
    };
    this.items.update((list) => {
      const next = list.map((row) => (row.id === existing.id ? item : row));
      this.saveLocal(next);
      return next;
    });
    return item;
  }

  private listPendingUploads(
    viewFiles: ProductViewFilesMap
  ): Array<{ metal: ProductMetalKey; angle: ProductViewAngle; file: File }> {
    const pending: Array<{ metal: ProductMetalKey; angle: ProductViewAngle; file: File }> = [];
    for (const metal of PRODUCT_METAL_KEYS) {
      for (const angle of PRODUCT_VIEW_ANGLES) {
        const file = viewFiles[metal][angle];
        if (file) pending.push({ metal, angle, file });
      }
    }
    return pending;
  }

  private buildForm(
    input: CatalogItemInput,
    viewFiles: ProductViewFilesMap,
    extraImages: File[]
  ): FormData {
    const form = new FormData();
    Object.entries(input).forEach(([key, value]) => {
      form.append(key, value === null || value === undefined ? '' : String(value));
    });
    for (const metal of PRODUCT_METAL_KEYS) {
      for (const angle of PRODUCT_VIEW_ANGLES) {
        const file = viewFiles[metal][angle];
        if (file) {
          form.append(viewFormField(metal, angle), file);
        }
      }
    }
    if (viewFiles.gold.pres) {
      form.append('image', viewFiles.gold.pres);
    }
    extraImages.forEach((file, i) => form.append('additionalImages', file, `extra-${i}`));
    return form;
  }

  private validateViewFiles(viewFiles: ProductViewFilesMap, requireAll: boolean): void {
    this.forEachViewFile(viewFiles, (file) => this.validateFile(file), requireAll);
  }

  private forEachViewFile(
    viewFiles: ProductViewFilesMap,
    fn: (file: File) => void,
    requireAll = false
  ): void {
    for (const metal of PRODUCT_METAL_KEYS) {
      for (const angle of PRODUCT_VIEW_ANGLES) {
        const file = viewFiles[metal][angle];
        if (requireAll && !file) {
          throw new Error(
            'Upload all 9 images: yellow, white, and rose gold — each with front, side, and top.'
          );
        }
        if (file) fn(file);
      }
    }
  }

  private viewsMapToDataUrls(
    viewFiles: ProductViewFilesMap
  ): Observable<ProductViewsByMetal> {
    const pending = this.listPendingUploads(viewFiles);
    return forkJoin(
      pending.map(({ metal, angle, file }) =>
        this.fileToDataUrl(file).pipe(map((url) => ({ metal, angle, url })))
      )
    ).pipe(
      map((rows) => {
        const views: ProductViewsByMetal = {};
        for (const { metal, angle, url } of rows) {
          views[metal] = { ...(views[metal] ?? {}), [angle]: url };
        }
        return views;
      })
    );
  }

  private validateFile(file: File): void {
    if (!environment.allowedMimeTypes.includes(file.type)) {
      throw new Error(
        `Unsupported file type. Use: ${environment.allowedMimeTypes.join(', ')}`
      );
    }
    const maxBytes = environment.maxImageSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error(
        `File too large. Maximum size is ${environment.maxImageSizeMb} MB.`
      );
    }
  }

  private fileToDataUrl(file: File): Observable<string> {
    return new Observable((subscriber) => {
      const reader = new FileReader();
      reader.onload = () => {
        subscriber.next(reader.result as string);
        subscriber.complete();
      };
      reader.onerror = () =>
        subscriber.error(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });
  }

  private loadLocal(): CatalogItem[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CatalogItem[];
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      /* fall through */
    }
    return this.migrateLegacyImages();
  }

  private migrateLegacyImages(): CatalogItem[] {
    try {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!legacy) {
        return [];
      }
      const parsed = JSON.parse(legacy) as Array<{
        id: string;
        title: string;
        category: string;
        fileName: string;
        mimeType: string;
        url: string;
        uploadedAt: string;
      }>;
      if (!Array.isArray(parsed) || !parsed.length) {
        return [];
      }
      const migrated: CatalogItem[] = parsed.map((row, index) => ({
        id: row.id,
        name: row.title,
        sku: `LEGACY-${index + 1}`,
        category: mapLegacyCategory(row.category),
        shortDescription: '',
        description: '',
        priceInr: null,
        weightGrams: null,
        metal: 'gold',
        purity: 'NA',
        published: true,
        featured: false,
        imageUrl: row.url,
        additionalImages: [],
        fileName: row.fileName,
        mimeType: row.mimeType,
        uploadedAt: row.uploadedAt,
      }));
      this.saveLocal(migrated);
      return migrated;
    } catch {
      return [];
    }
  }

  private saveLocal(items: CatalogItem[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      throw new Error(
        'Storage full. Remove some items or connect a backend API.'
      );
    }
  }
}

function mapLegacyCategory(category: string): NizamCategoryId {
  const map: Record<string, NizamCategoryId> = {
    products: 'gold-jewelry',
    collections: 'bridal-wedding',
    banners: 'gifts-occasions',
    store: 'silver-jewelry',
  };
  return map[category] ?? 'gold-jewelry';
}