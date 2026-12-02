import { render } from 'preact';
import { App } from './ui/App.tsx';
import { boot } from './app/store.ts';
import { persist } from './db/index.ts';
// la cuenta se importa antes de cualquier escritura para que la cola de sincronización vea todos los cambios
import { initCloud, restoreReturnHash } from './app/cloud.ts';
import './ui/styles.css';

import { listenInstall, scheduleInstallPrompt } from './app/install.ts';

listenInstall();
restoreReturnHash();
render(<App />, document.getElementById('app')!);
void boot()
  .then(() => persist())
  .then(() => {
    scheduleInstallPrompt();
    return initCloud();
  })
  .catch(() => {});
