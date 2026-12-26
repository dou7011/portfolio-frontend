import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiSuccess } from '../models/api.interface';
import { ImagePurpose, compressImage } from '../utils/compress-image';

@Injectable({
  providedIn: 'root',
})
export class UploadService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/upload`;

  uploadImage(file: File, purpose: ImagePurpose): Observable<ApiSuccess<{ url: string }>> {
    return from(compressImage(file, purpose)).pipe(
      switchMap((image) => {
        const formData = new FormData();
        formData.append('image', image);
        return this.http.post<ApiSuccess<{ url: string }>>(this.apiUrl, formData);
      }),
    );
  }
}