import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ContactMessage } from '../models/contact-message.model';
import {
  WhatsappRequest,
  WhatsappRequestStatus,
} from '../models/whatsapp-request.model';

@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly http = inject(HttpClient);

  readonly apiEnabled = Boolean(environment.apiBaseUrl);

  private opts(extra?: { params?: HttpParams }) {
    return {
      headers: new HttpHeaders({ 'x-admin-pin': environment.adminPin }),
      ...extra,
    };
  }

  listWhatsappRequests(
    status?: WhatsappRequestStatus
  ): Observable<WhatsappRequest[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http
      .get<{ data: WhatsappRequest[] }>(
        `${environment.apiBaseUrl}/api/admin/whatsapp/requests`,
        this.opts({ params })
      )
      .pipe(map((res) => res.data ?? []));
  }

  updateWhatsappRequestStatus(
    id: string,
    status: WhatsappRequestStatus
  ): Observable<WhatsappRequest> {
    return this.http
      .patch<{ data: WhatsappRequest }>(
        `${environment.apiBaseUrl}/api/admin/whatsapp/requests/${id}`,
        { status },
        this.opts()
      )
      .pipe(map((res) => res.data));
  }

  listContactMessages(): Observable<ContactMessage[]> {
    return this.http.get<ContactMessage[]>(
      `${environment.apiBaseUrl}/api/admin/messages`,
      this.opts()
    );
  }
}