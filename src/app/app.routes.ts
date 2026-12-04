import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AdminShellComponent } from './layout/admin-shell/admin-shell.component';
import { GalleryComponent } from './pages/gallery/gallery.component';
import { LoginComponent } from './pages/login/login.component';
import { InquiriesComponent } from './pages/inquiries/inquiries.component';
import { UploadComponent } from './pages/upload/upload.component';
import { BulkImportComponent } from './pages/bulk-import/bulk-import.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'admin' },
  { path: 'login', component: LoginComponent },
  {
    path: 'admin',
    component: AdminShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'catalog' },
      { path: 'catalog', component: GalleryComponent },
      { path: 'catalog/add', component: UploadComponent },
      { path: 'catalog/edit/:id', component: UploadComponent },
      { path: 'catalog/bulk', component: BulkImportComponent },
      { path: 'upload', redirectTo: 'catalog/add', pathMatch: 'full' },
      { path: 'gallery', redirectTo: 'catalog', pathMatch: 'full' },
      { path: 'inquiries', component: InquiriesComponent },
    ],
  },
  { path: '**', redirectTo: 'admin' },
];