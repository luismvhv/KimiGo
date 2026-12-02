import { signal } from '@preact/signals';

const parse = () => (location.hash.replace(/^#/, '') || '/').split('?')[0]!;
export const route = signal(parse());
addEventListener('hashchange', () => {
  route.value = parse();
  scrollTo(0, 0);
});
export const go = (path: string) => {
  location.hash = path;
};
