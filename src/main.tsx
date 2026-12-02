import { render } from 'preact';
import { App } from './ui/App.tsx';
import { boot } from './app/store.ts';
import { persist } from './db/index.ts';
import './ui/styles.css';

render(<App />, document.getElementById('app')!);
void boot().then(() => persist());
