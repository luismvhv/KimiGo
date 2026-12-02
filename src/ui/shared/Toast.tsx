import { signal } from '@preact/signals';

const msg = signal<string | undefined>(undefined);
let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string) {
  msg.value = text;
  clearTimeout(timer);
  timer = setTimeout(() => (msg.value = undefined), 2600);
}
export function ToastHost() {
  return msg.value ? (
    <div class="toast" role="status">
      {msg.value}
    </div>
  ) : null;
}
