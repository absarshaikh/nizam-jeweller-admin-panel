import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  METAL_OPTIONS,
  NIZAM_CATEGORIES,
  PURITY_OPTIONS,
  NizamCategoryId,
} from '../../core/constants/catalog-categories';
import {
  PRODUCT_METAL_KEYS,
  PRODUCT_METAL_LABELS,
  PRODUCT_VIEW_ANGLES,
  PRODUCT_VIEW_LABELS,
  ProductMetalKey,
  ProductViewAngle,
  ProductViewsByMetal,
  ProductViewFilesMap,
  emptyViewFilesMap,
  viewSlotKey,
} from '../../core/constants/product-views';
import { CatalogItem } from '../../core/models/catalog-item.model';
import { CatalogService } from '../../core/services/catalog.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, RouterLink],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss',
})
export class UploadComponent implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);

  readonly categories = NIZAM_CATEGORIES;
  readonly metalOptions = METAL_OPTIONS;
  readonly purityOptions = PURITY_OPTIONS;
  readonly maxMb = environment.maxImageSizeMb;
  readonly useApi = Boolean(environment.apiBaseUrl);
  readonly metalKeys = PRODUCT_METAL_KEYS;
  readonly metalLabels = PRODUCT_METAL_LABELS;
  readonly viewAngles = PRODUCT_VIEW_ANGLES;
  readonly viewLabels = PRODUCT_VIEW_LABELS;

  viewFiles = signal<ProductViewFilesMap>(emptyViewFilesMap());
  viewPreviews = signal<Record<string, string>>({});
  existingViews = signal<ProductViewsByMetal>({});
  extraFiles = signal<File[]>([]);
  dragView = signal<string | null>(null);
  submitting = signal(false);
  message = signal<{ type: 'ok' | 'err'; text: string } | null>(null);
  readonly editId = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    sku: [
      '',
      [
        Validators.required,
        Validators.maxLength(40),
        Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9-_.]*$/),
      ],
    ],
    category: ['' as NizamCategoryId | ''],
    shortDescription: ['', [Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.maxLength(4000)]],
    priceInr: [null as number | null],
    weightGrams: [null as number | null],
    metal: ['gold', Validators.required],
    purity: ['22K', Validators.required],
    published: [true],
    featured: [false],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }
    this.editId.set(id);
    const load = (item: CatalogItem | undefined) => {
      if (!item) {
        this.message.set({ type: 'err', text: 'Product not found in catalogue.' });
        return;
      }
      this.form.patchValue({
        name: item.name,
        sku: item.sku,
        category: item.category,
        shortDescription: item.shortDescription,
        description: item.description,
        priceInr: item.priceInr,
        weightGrams: item.weightGrams,
        metal: item.metal,
        purity: item.purity,
        published: item.published,
        featured: item.featured,
      });
      const views = { ...(item.views ?? {}) };
      if (!views.gold?.pres && item.imageUrl) {
        views.gold = { ...views.gold, pres: item.imageUrl };
      }
      this.existingViews.set(views);
    };

    const local = this.catalog.findLocal(id);
    if (local) {
      load(local);
      return;
    }
    this.catalog.refreshFromApi().subscribe({
      next: () => load(this.catalog.findLocal(id)),
      error: () =>
        this.message.set({ type: 'err', text: 'Could not load this product.' }),
    });
  }

  isEdit(): boolean {
    return this.editId() !== null;
  }

  categoryHint(): string {
    const id = this.form.controls.category.value;
    if (!id) return 'Optional — leave blank if this SKU is not tied to a store collection page.';
    return this.categories.find((c) => c.id === id)?.pageHint ?? '';
  }

  fieldError(controlName: keyof typeof this.form.controls): string | null {
    const control = this.form.controls[controlName];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['required']) {
      return 'This field is required.';
    }
    if (control.errors['maxlength']) {
      return `Max length is ${control.errors['maxlength'].requiredLength} characters.`;
    }
    if (control.errors['pattern'] && controlName === 'sku') {
      return 'SKU can use letters, numbers, hyphens, underscores, and dots.';
    }
    return 'Invalid value.';
  }

  onViewSelected(event: Event, metal: ProductMetalKey, angle: ProductViewAngle): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.setViewFile(metal, angle, file);
  }

  onExtraSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.addExtraFiles(Array.from(input.files));
      input.value = '';
    }
  }

  onViewDrop(event: DragEvent, metal: ProductMetalKey, angle: ProductViewAngle): void {
    event.preventDefault();
    this.dragView.set(null);
    const file = event.dataTransfer?.files?.[0];
    if (file?.type.startsWith('image/')) {
      this.setViewFile(metal, angle, file);
    }
  }

  onViewDragOver(event: DragEvent, metal: ProductMetalKey, angle: ProductViewAngle): void {
    event.preventDefault();
    this.dragView.set(viewSlotKey(metal, angle));
  }

  onViewDragLeave(): void {
    this.dragView.set(null);
  }

  removeView(metal: ProductMetalKey, angle: ProductViewAngle): void {
    const key = viewSlotKey(metal, angle);
    this.viewFiles.update((files) => ({
      ...files,
      [metal]: { ...files[metal], [angle]: null },
    }));
    this.viewPreviews.update((previews) => {
      const next = { ...previews };
      delete next[key];
      return next;
    });
    if (this.isEdit()) {
      this.existingViews.update((views) => {
        const layer = { ...(views[metal] ?? {}) };
        delete layer[angle];
        return { ...views, [metal]: layer };
      });
    }
  }

  viewPreview(metal: ProductMetalKey, angle: ProductViewAngle): string | null {
    const key = viewSlotKey(metal, angle);
    return (
      this.viewPreviews()[key] ?? this.existingViews()[metal]?.[angle] ?? null
    );
  }

  slotKey(metal: ProductMetalKey, angle: ProductViewAngle): string {
    return viewSlotKey(metal, angle);
  }

  removeExtra(index: number): void {
    this.extraFiles.update((list) => list.filter((_, i) => i !== index));
  }

  submit(): void {
    this.form.markAllAsTouched();
    this.message.set(null);

    if (this.form.invalid) {
      this.message.set({ type: 'err', text: 'Fix the highlighted fields and try again.' });
      return;
    }

    const editId = this.editId();
    const files = this.viewFiles();
    const missingMsg =
      'Upload all 9 images: yellow, white, and rose gold — each with front, side, and top.';
    for (const metal of PRODUCT_METAL_KEYS) {
      for (const angle of PRODUCT_VIEW_ANGLES) {
        const hasFile = Boolean(files[metal][angle]);
        const hasExisting = Boolean(this.existingViews()[metal]?.[angle]);
        if (!editId && !hasFile) {
          this.message.set({ type: 'err', text: missingMsg });
          return;
        }
        if (editId && !hasFile && !hasExisting) {
          this.message.set({
            type: 'err',
            text: `Missing ${PRODUCT_METAL_LABELS[metal]} ${PRODUCT_VIEW_LABELS[angle].toLowerCase()} — upload or keep existing.`,
          });
          return;
        }
      }
    }

    const sku = this.form.controls.sku.value;
    if (this.catalog.skuExists(sku, editId ?? undefined)) {
      this.message.set({ type: 'err', text: 'This SKU already exists. Choose a unique SKU.' });
      return;
    }

    const value = this.form.getRawValue();
    const payload = {
      ...value,
      priceInr: value.priceInr === null || Number.isNaN(value.priceInr) ? null : value.priceInr,
      weightGrams:
        value.weightGrams === null || Number.isNaN(value.weightGrams) ? null : value.weightGrams,
    };

    this.submitting.set(true);

    const request$ = editId
      ? this.catalog.update(editId, payload, files, this.extraFiles())
      : this.catalog.create(payload, files, this.extraFiles());

    request$.subscribe({
      next: () => {
        this.submitting.set(false);
        this.message.set({
          type: 'ok',
          text: editId
            ? `“${value.name}” was updated.`
            : `“${value.name}” was saved and will appear on the ${this.labelForCategory(value.category)} page when published.`,
        });
        if (!editId) {
          this.resetForm();
        }
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const apiError =
          typeof err === 'object' && err && 'error' in err
            ? (err as { error?: { error?: string } }).error?.error
            : undefined;
        const text =
          apiError || (err instanceof Error ? err.message : 'Could not save this product.');
        this.message.set({ type: 'err', text });
      },
    });
  }

  private labelForCategory(id: NizamCategoryId | ''): string {
    if (!id) return 'catalogue';
    return this.categories.find((c) => c.id === id)?.label ?? 'catalogue';
  }

  private resetForm(): void {
    this.form.reset({
      name: '',
      sku: '',
      category: '',
      shortDescription: '',
      description: '',
      priceInr: null,
      weightGrams: null,
      metal: 'gold',
      purity: '22K',
      published: true,
      featured: false,
    });
    this.viewFiles.set(emptyViewFilesMap());
    this.viewPreviews.set({});
    this.existingViews.set({});
    this.extraFiles.set([]);
  }

  private setViewFile(metal: ProductMetalKey, angle: ProductViewAngle, file: File): void {
    if (!file.type.startsWith('image/')) {
      this.message.set({ type: 'err', text: 'Only image files are allowed.' });
      return;
    }
    const key = viewSlotKey(metal, angle);
    this.viewFiles.update((current) => ({
      ...current,
      [metal]: { ...current[metal], [angle]: file },
    }));
    this.existingViews.update((views) => {
      const layer = { ...(views[metal] ?? {}) };
      delete layer[angle];
      return { ...views, [metal]: layer };
    });
    const reader = new FileReader();
    reader.onload = () =>
      this.viewPreviews.update((previews) => ({
        ...previews,
        [key]: reader.result as string,
      }));
    reader.readAsDataURL(file);
    this.message.set(null);
  }

  private addExtraFiles(files: File[]): void {
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length) {
      this.extraFiles.update((list) => [...list, ...images]);
    }
  }
}