import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Skeleton } from 'primeng/skeleton';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { RecognitionService } from '../../core/services/recognition.service';
import { RecognitionResponse } from '../../core/models';

type ScanTab = 'upload' | 'camera';

const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-scan',
  imports: [CommonModule, RouterLink, Skeleton, TranslatePipe],
  templateUrl: './scan.component.html',
  styleUrl: './scan.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ScanComponent implements OnDestroy {
  @ViewChild('videoEl') private videoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('fileInput') private fileInput?: ElementRef<HTMLInputElement>;

  private recognitionService = inject(RecognitionService);
  private router = inject(Router);
  private translate = inject(TranslateService);

  protected readonly activeTab = signal<ScanTab>('upload');
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly pendingBlob = signal<Blob | null>(null);
  protected readonly pendingFilename = signal<string>('capture.png');
  protected readonly isDragOver = signal<boolean>(false);
  protected readonly isRecognizing = signal<boolean>(false);
  protected readonly result = signal<RecognitionResponse | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly cameraReady = signal<boolean>(false);
  protected readonly cameraError = signal<string | null>(null);

  protected readonly canRecognize = computed(() =>
    this.pendingBlob() !== null && !this.isRecognizing()
  );

  protected readonly confidencePercent = computed(() => {
    const r = this.result();
    return r ? Math.round(r.confidence * 100) : 0;
  });

  private cameraStream: MediaStream | null = null;

  ngOnDestroy(): void {
    this.stopCamera();
    this.releasePreview();
  }

  protected setTab(tab: ScanTab): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.errorMessage.set(null);
    if (tab === 'camera') {
      void this.startCamera();
    } else {
      this.stopCamera();
    }
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.handleFile(file);
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.handleFile(file);
  }

  protected openFileDialog(): void {
    this.fileInput?.nativeElement.click();
  }

  private handleFile(file: File): void {
    if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
      this.errorMessage.set(this.translate.instant('scan.errorUnsupportedFormat'));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.errorMessage.set(this.translate.instant('scan.errorFileTooLarge'));
      return;
    }
    this.errorMessage.set(null);
    this.result.set(null);
    this.setPending(file, file.name);
  }

  private setPending(blob: Blob, filename: string): void {
    this.releasePreview();
    this.pendingBlob.set(blob);
    this.pendingFilename.set(filename);
    this.previewUrl.set(URL.createObjectURL(blob));
  }

  private releasePreview(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set(null);
  }

  private async startCamera(): Promise<void> {
    if (this.cameraStream) return;
    this.cameraError.set(null);
    this.cameraReady.set(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      this.cameraStream = stream;
      // Wait a microtask so the @if renders the <video> element.
      queueMicrotask(() => {
        const video = this.videoRef?.nativeElement;
        if (video) {
          video.srcObject = stream;
          video.play().then(() => this.cameraReady.set(true)).catch(() => {});
        }
      });
    } catch (err) {
      console.error('Camera error:', err);
      this.cameraError.set(this.translate.instant('scan.errorCameraAccess'));
    }
  }

  private stopCamera(): void {
    this.cameraStream?.getTracks().forEach(track => track.stop());
    this.cameraStream = null;
    this.cameraReady.set(false);
    const video = this.videoRef?.nativeElement;
    if (video) video.srcObject = null;
  }

  protected captureFrame(): void {
    const video = this.videoRef?.nativeElement;
    if (!video || !this.cameraReady()) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(blob => {
      if (blob) {
        this.result.set(null);
        this.errorMessage.set(null);
        this.setPending(blob, `capture-${Date.now()}.png`);
      }
    }, 'image/png');
  }

  protected recognize(): void {
    const blob = this.pendingBlob();
    if (!blob) return;
    this.isRecognizing.set(true);
    this.errorMessage.set(null);
    this.result.set(null);
    this.recognitionService.recognize(blob, this.pendingFilename()).subscribe({
      next: data => {
        this.result.set(data);
        this.isRecognizing.set(false);
      },
      error: err => {
        console.error('Recognition error:', err);
        this.isRecognizing.set(false);
        this.errorMessage.set(
          err?.error?.detail
            ?? this.translate.instant('scan.errorRecognitionFailed')
        );
      }
    });
  }

  protected reset(): void {
    this.releasePreview();
    this.pendingBlob.set(null);
    this.pendingFilename.set('capture.png');
    this.result.set(null);
    this.errorMessage.set(null);
  }

  protected goToPokemon(): void {
    const r = this.result();
    if (!r?.pokemonId) return;
    this.router.navigate(['/pokemon', r.pokemonId]);
  }
}
