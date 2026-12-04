import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { AdminDataService } from '../../core/services/admin-data.service';
import { ContactMessage } from '../../core/models/contact-message.model';
import {
  WhatsappRequest,
  WhatsappRequestStatus,
} from '../../core/models/whatsapp-request.model';

type ActiveTab = 'whatsapp' | 'contact';

@Component({
  selector: 'app-inquiries',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './inquiries.component.html',
  styleUrl: './inquiries.component.scss',
})
export class InquiriesComponent implements OnInit {
  private readonly adminData = inject(AdminDataService);

  readonly apiEnabled = this.adminData.apiEnabled;

  tab = signal<ActiveTab>('whatsapp');
  loading = signal(false);
  error = signal('');

  whatsappRequests = signal<WhatsappRequest[]>([]);
  contactMessages = signal<ContactMessage[]>([]);
  statusFilter = signal<WhatsappRequestStatus | 'all'>('all');
  expandedId = signal<string | null>(null);
  updatingId = signal<string | null>(null);

  ngOnInit(): void {
    if (this.apiEnabled) {
      this.reload();
    }
  }

  setTab(value: ActiveTab): void {
    this.tab.set(value);
  }

  reload(): void {
    if (!this.apiEnabled) {
      this.error.set('Set apiBaseUrl in environment.ts to connect to the API.');
      return;
    }

    this.loading.set(true);
    this.error.set('');

    const status = this.statusFilter();
    forkJoin({
      whatsapp: this.adminData.listWhatsappRequests(
        status === 'all' ? undefined : status
      ),
      contact: this.adminData.listContactMessages(),
    }).subscribe({
      next: ({ whatsapp, contact }) => {
        this.whatsappRequests.set(whatsapp);
        this.contactMessages.set(contact);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(
          'Could not load data. Check apiBaseUrl, admin PIN, and API CORS for this admin URL.'
        );
        this.loading.set(false);
      },
    });
  }

  onStatusFilterChange(value: WhatsappRequestStatus | 'all'): void {
    this.statusFilter.set(value);
    this.reloadWhatsapp();
  }

  reloadWhatsapp(): void {
    const status = this.statusFilter();
    this.adminData
      .listWhatsappRequests(status === 'all' ? undefined : status)
      .subscribe({
        next: (rows) => this.whatsappRequests.set(rows),
        error: () => this.error.set('Could not refresh WhatsApp requests.'),
      });
  }

  toggleExpand(id: string): void {
    this.expandedId.update((cur) => (cur === id ? null : id));
  }

  setRequestStatus(id: string, status: WhatsappRequestStatus): void {
    this.updatingId.set(id);
    this.adminData.updateWhatsappRequestStatus(id, status).subscribe({
      next: (row) => {
        this.whatsappRequests.update((list) =>
          list.map((item) => (item.id === row.id ? row : item))
        );
        this.updatingId.set(null);
      },
      error: () => {
        this.error.set('Could not update status.');
        this.updatingId.set(null);
      },
    });
  }

  typeLabel(type: WhatsappRequest['type']): string {
    return type === 'custom_design' ? 'Custom design' : 'Product quote';
  }

  statusLabel(status: WhatsappRequestStatus): string {
    const map: Record<WhatsappRequestStatus, string> = {
      new: 'New',
      read: 'Read',
      closed: 'Closed',
    };
    return map[status];
  }
}