import { Component, ChangeDetectionStrategy, input, output, computed, inject } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-error-message',
  imports: [TranslatePipe],
  templateUrl: './error-message.component.html',
  styleUrl: './error-message.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ErrorMessageComponent {
  private translate = inject(TranslateService);

  messageInput = input<string | undefined>(undefined, { alias: 'message' });
  showRetry = input<boolean>(true);
  retry = output<void>();

  message = computed<string>(() => this.messageInput() ?? this.translate.instant('errorMessage.defaultMessage'));

  onRetry(): void {
    this.retry.emit();
  }
}
