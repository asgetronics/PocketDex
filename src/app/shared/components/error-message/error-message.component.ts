import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';

@Component({
  selector: 'app-error-message',
  imports: [],
  templateUrl: './error-message.component.html',
  styleUrl: './error-message.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ErrorMessageComponent {
  message = input<string>('Ha ocurrido un error. Por favor, inténtalo de nuevo.');
  showRetry = input<boolean>(true);
  retry = output<void>();

  onRetry(): void {
    this.retry.emit();
  }
}
