import { expect, test, type Page } from '@playwright/test';

// Sin reconocimiento de voz en el navegador de test: la app cambia los ejercicios S por dictado (W3).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // @ts-expect-error eliminar la API para el test
    delete window.webkitSpeechRecognition;
    // @ts-expect-error idem
    delete window.SpeechRecognition;
  });
});

test('arranca, muestra el plan de hoy y navega por las pestañas', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: /KimiGo/ }).first()).toBeVisible();
  await expect(page.getByText('El plan de hoy')).toBeVisible();
  await page.getByRole('link', { name: 'Fude' }).click();
  await expect(page.getByRole('heading', { name: /Fude/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /あいうえお/ }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Dōjō' }).click();
  // tres modos; el reto personal muestra la ruta de temas aunque aún no haya meta
  await expect(page.getByText('Exámenes oficiales')).toBeVisible();
  await page.getByRole('link', { name: /Reto personal/ }).click();
  await expect(page.getByText('Saludos y cortesía')).toBeVisible();
  await page.getByRole('link', { name: 'Progreso' }).click();
  await expect(page.getByText('Sellos de estación', { exact: false })).toBeVisible();
});

/** Dibuja en el lienzo los trazos de la plantilla (caja 109) como lo haría un dedo. */
async function drawTemplate(page: Page, char: string) {
  const data = await page.evaluate(async (c) => {
    const r = await fetch('data/kana.json');
    const list = (await r.json()) as { char: string; strokes: { pts: number[] }[] }[];
    return list.find((k) => k.char === c)!.strokes.map((s) => s.pts);
  }, char);
  const box = (await page.locator('svg.pad').last().boundingBox())!;
  for (const pts of data) {
    const at = (i: number) => [box.x + (pts[i]! / 109) * box.width, box.y + (pts[i + 1]! / 109) * box.height] as const;
    await page.mouse.move(...at(0));
    await page.mouse.down();
    for (let i = 2; i < pts.length; i += 2) await page.mouse.move(...at(i), { steps: 2 });
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
}

test('Fude: aprende あ de memoria (aceleración e → f) y entra en el SRS', async ({ page }) => {
  await page.goto('/#/fude/c/%E3%81%82');
  await expect(page.getByText('書き順')).toBeVisible();
  await page.getByRole('button', { name: 'Intentar de memoria' }).click();
  await expect(page.getByText('思い出して書く')).toBeVisible();
  await drawTemplate(page, 'あ');
  await expect(page.getByText('書き取り')).toBeVisible();
  await drawTemplate(page, 'あ');
  await expect(page.getByText('¡Aprendido!').first()).toBeVisible();
  // en su grupo (あ行) aparece como aprendido
  await page.goto('/#/fude/g/hira-%E3%81%82');
  await expect(page.locator('button.kchar[data-s="ok"]', { hasText: 'あ' })).toBeVisible();
});

/** Dibuja un carácter de kana.json en el último lienzo, con escala y desplazamiento. */
async function drawKana(page: Page, char: string, scale = 1, dx = 0) {
  const strokes = await page.evaluate(async (c) => {
    const list = (await (await fetch('data/kana.json')).json()) as { char: string; strokes: { pts: number[] }[] }[];
    return list.find((k) => k.char === c)!.strokes.map((s) => s.pts);
  }, char);
  const box = (await page.locator('svg.pad').last().boundingBox())!;
  for (const s of strokes) {
    const at = (i: number) =>
      [
        box.x + ((54.5 + (s[i]! - 54.5) * scale + dx) / 109) * box.width,
        box.y + ((54.5 + (s[i + 1]! - 54.5) * scale) / 109) * box.height,
      ] as const;
    await page.mouse.move(...at(0));
    await page.mouse.down();
    for (let i = 2; i < s.length; i += 2) await page.mouse.move(...at(i), { steps: 2 });
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
}

test('Fude por grupos: Conoce → Traza (calco + dibujo libre con %) en あ行 y práctica con palabras', async ({
  page,
}) => {
  await page.goto('/#/fude');
  await page.getByRole('link', { name: /Continuar: あ い う え お/ }).click();
  await expect(page.getByText('安', { exact: true })).toBeVisible(); // origen de あ
  for (const c of 'あいうえお') {
    await page.getByRole('button', { name: /cómo se traza/ }).click();
    await page.getByRole('button', { name: 'Practicar' }).click();
    await drawKana(page, c);
    await page.getByText('Ahora sin guía').waitFor();
    await drawKana(page, c, 0.7, 8);
    await expect(page.getByText('¡Bien dibujado!').first()).toBeVisible();
    await page.getByRole('button', { name: /Continuar/ }).click();
  }
  await page.getByRole('button', { name: 'Empezar' }).click();
  const seen = new Set<string>();
  for (let s = 0; s < 40; s++) {
    if (
      await page
        .getByText(/Grupo completado|Casi\. Inténtalo/)
        .first()
        .isVisible()
    )
      break;
    const prompt = await page
      .locator('.prompt')
      .innerText()
      .catch(() => '');
    if (prompt) seen.add(prompt);
    const cont = page.locator('.player').getByRole('button', { name: 'Continuar' });
    if (await cont.isVisible()) {
      await cont.click({ timeout: 2000 }).catch(() => {});
      continue;
    }
    if (await page.getByRole('button', { name: 'Ver solución' }).isVisible()) {
      await page
        .getByRole('button', { name: 'Ver solución' })
        .click({ timeout: 2000 })
        .catch(() => {});
      continue;
    }
    const o = page.locator('button.option:enabled').first();
    if (await o.isVisible()) {
      await o.click({ timeout: 2000 }).catch(() => {});
      continue;
    }
    await page.waitForTimeout(100);
  }
  expect(seen.size).toBeGreaterThanOrEqual(3);
  await expect(page.getByText(/Grupo completado|Casi\. Inténtalo/).first()).toBeVisible();
});

test('空書き: un dibujo con los trazos desordenados no aprueba', async ({ page }) => {
  await page.goto('/#/fude/air/%E3%81%84');
  const strokes = await page.evaluate(async () => {
    const list = (await (await fetch('data/kana.json')).json()) as { char: string; strokes: { pts: number[] }[] }[];
    return list.find((k) => k.char === 'い')!.strokes.map((s) => s.pts);
  });
  const box = (await page.locator('svg.pad').last().boundingBox())!;
  for (const s of [...strokes].reverse()) {
    await page.mouse.move(box.x + (s[0]! / 109) * box.width, box.y + (s[1]! / 109) * box.height);
    await page.mouse.down();
    for (let i = 2; i < s.length; i += 2)
      await page.mouse.move(box.x + (s[i]! / 109) * box.width, box.y + (s[i + 1]! / 109) * box.height, { steps: 2 });
    await page.mouse.up();
  }
  await expect(page.getByText(/Hace falta al menos un 75/)).toBeVisible();
  await expect(page.getByText(/está en otro orden/).first()).toBeVisible();
});

test('Fude: un trazo en dirección contraria se rechaza', async ({ page }) => {
  await page.goto('/#/fude/c/%E3%81%84');
  await page.getByRole('button', { name: 'Calcar' }).click();
  const pts = await page.evaluate(async () => {
    const list = (await (await fetch('data/kana.json')).json()) as { char: string; strokes: { pts: number[] }[] }[];
    return list.find((k) => k.char === 'い')!.strokes[0]!.pts;
  });
  const box = (await page.locator('svg.pad').last().boundingBox())!;
  const rev: number[][] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2)
    rev.push([box.x + (pts[i]! / 109) * box.width, box.y + (pts[i + 1]! / 109) * box.height]);
  await page.mouse.move(rev[0]![0]!, rev[0]![1]!);
  await page.mouse.down();
  for (const p of rev.slice(1)) await page.mouse.move(p[0]!, p[1]!, { steps: 2 });
  await page.mouse.up();
  await expect(page.getByText('Dirección incorrecta')).toBeVisible();
});

/** Responde lo que haya en pantalla (primera opción, fichas en orden, texto) hasta el final de la unidad. */
async function playUnit(page: Page) {
  for (let step = 0; step < 60; step++) {
    if (
      await page
        .getByText(/Unidad superada|Casi\. Inténtalo/)
        .first()
        .isVisible()
    )
      return;
    const cont = page.locator('.player').getByRole('button', { name: 'Continuar' });
    if (await cont.isVisible()) {
      await cont.click({ timeout: 2000 }).catch(() => {});
      continue;
    }
    const option = page.locator('button.option:enabled').first();
    if (await option.isVisible()) {
      await option.click({ timeout: 2000 }).catch(() => {});
      continue;
    }
    if (await page.locator('.tiles button.tile:not(.used)').first().isVisible()) {
      while (await page.locator('.tiles button.tile:not(.used)').count())
        await page.locator('.tiles button.tile:not(.used)').first().click();
      await page.getByRole('button', { name: 'Comprobar' }).click();
      continue;
    }
    const input = page.locator('input.input');
    if (await input.isVisible()) {
      await input.fill('konnichiha');
      await page.getByRole('button', { name: 'Comprobar' }).click();
      continue;
    }
    await page.waitForTimeout(100);
  }
}

test('Dōjō: ruta de unidades cortas, pista, explicación del error y repetición', async ({ page }) => {
  await page.goto('/#/dojo/T01');
  await page.getByRole('button', { name: 'Activar tema' }).click();
  // la primera sección está desplegada con su ruta; solo la primera unidad está abierta
  await expect(page.locator('.unit')).toHaveCount(4);
  await expect(page.locator('.unit[data-s="current"]')).toHaveCount(1);
  await expect(page.locator('.unit[data-s="locked"]')).toHaveCount(3);
  await expect(page.locator('.unit').first().locator('.graph, .fude-badge').first()).toBeVisible();
  await page.locator('.unit[data-s="current"] a.dot').click();
  await page.locator('.player').waitFor();
  // presentación de lo nuevo hasta la primera pregunta de elegir
  for (let i = 0; i < 20 && !(await page.locator('button.option').first().isVisible()); i++)
    await page
      .locator('.player')
      .getByRole('button', { name: 'Continuar' })
      .click({ timeout: 2000 })
      .catch(() => {});
  // como mucho 10 preguntas
  const counter = await page.locator('.player .top .small').innerText();
  // pista: en las preguntas de elegir elimina opciones (el orden de las preguntas es aleatorio:
  // si la primera es de escribir, la pista da la primera letra)
  if (await page.locator('button.option').first().isVisible()) {
    await page.getByRole('button', { name: /Pista/ }).click();
    await expect(page.locator('button.option[data-state="off"]')).toHaveCount(2);
    // responde mal a propósito: aparece el porqué
    await page.locator('button.option:not([data-state="off"])').first().click();
    if (await page.locator('.feedback.bad').isVisible()) await expect(page.locator('.why')).toBeVisible();
  }
  expect(counter).toMatch(/^\d+\/\d+$/);
  await playUnit(page);
  const passed = await page.getByText('¡Unidad superada!').isVisible();
  if (!passed) await expect(page.getByRole('button', { name: 'Repetir' })).toBeVisible();
  else await expect(page.getByRole('link', { name: /Siguiente unidad/ })).toBeVisible();
});

test('Dōjō: las unidades tienen como mucho 10 preguntas', async ({ page }) => {
  await page.goto('/#/dojo/T02/L.T02.1/vocab');
  await page.locator('.player').waitFor();
  const [, total] = (await page.locator('.player .top .small').innerText()).split('/').map(Number);
  expect(total).toBeLessThanOrEqual(8 + 10); // 8 presentaciones de la lección + 10 preguntas como máximo
});

test('Fude: grafías de una unidad en verde/gris', async ({ page }) => {
  await page.goto('/#/fude/set/' + encodeURIComponent('先生あ'));
  await expect(page.locator('.kchar[data-s="todo"]')).toHaveCount(3);
  await page.getByRole('link', { name: /Practicar la siguiente/ }).click();
  await expect(page.getByText('書き順')).toBeVisible();
});

test('Progreso → vocabulario aprendido con ficha de diccionario', async ({ page }) => {
  await page.goto('/#/dojo/T02/L.T02.1/vocab');
  await playUnit(page);
  await page.goto('/#/progress');
  await page.getByRole('link', { name: /Palabras/ }).click();
  await expect(page.getByRole('heading', { name: 'Vocabulario aprendido' })).toBeVisible();
  await page.getByRole('button', { name: 'Por tipo de palabra' }).click();
  await expect(page.getByText('Sustantivo')).toBeVisible();
  await page.locator('.wordrow').filter({ hasText: '名前' }).click();
  await expect(page.getByRole('dialog')).toContainText('namae');
  await expect(page.getByRole('dialog')).toContainText('Kanji que la componen');
});

test('Ajustes: rōmaji bajo el japonés en Dōjō', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel(/Rōmaji debajo del japonés/).check();
  await page.goto('/#/dojo/T02/L.T02.1/vocab');
  await expect(page.locator('.romaji').first()).toBeVisible();
});

test('Ajustes: cambia la interfaz a inglés y exporta la copia', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Today' })).toBeVisible();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/^kimigo-.*\.json$/);
});

test('el motor japonés de Kantoro arranca en el worker y lee kanji y números', async ({ page }) => {
  await page.goto('/');
  const out = await page.evaluate(async () => {
    const w = new Worker('jp-worker.js');
    const ready = await new Promise<{ ev: string; ms: number }>((res) => (w.onmessage = (e) => res(e.data)));
    const toks = await new Promise<{ toks: { surface_form: string; pronunciation?: string }[] }>((res) => {
      w.onmessage = (e) => res(e.data);
      w.postMessage({ id: 1, text: '私はガルシアです' });
    });
    return { ready, pron: toks.toks.map((t) => t.pronunciation).join('') };
  });
  expect(out.ready.ev).toBe('ready');
  expect(out.pron).toBe('ワタシワガルシアデス');
});

test('si una pestaña antigua bloquea la base de datos, avisa y sigue sola al cerrarla', async ({ context }) => {
  // pestaña «dormida» de una versión anterior con la base de datos v1 abierta (no atiende versionchange)
  const old = await context.newPage();
  await old.goto('/icons/icon.svg');
  await old.evaluate(
    () =>
      new Promise<void>((res) => {
        const r = indexedDB.open('kimigo', 10);
        r.onupgradeneeded = () => {
          const d = r.result;
          const ks: Record<string, string> = {
            cards: 'id',
            themes: 'theme',
            writing: 'char',
            profile: 'id',
            days: 'date',
            mnemonics: 'itemId',
          };
          for (const [n, k] of Object.entries(ks)) d.createObjectStore(n, { keyPath: k });
          d.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true });
        };
        r.onsuccess = () => {
          (window as unknown as { keep: IDBDatabase }).keep = r.result;
          res();
        };
      }),
  );
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByText('Hay otra pestaña de KimiGo abierta')).toBeVisible();
  await old.close();
  await expect(page.getByText('El plan de hoy')).toBeVisible({ timeout: 10000 });
});

test('Cuenta: «Continuar con Google» redirige al login de Google de Supabase (PKCE) y vuelve a la app', async ({
  page,
}) => {
  let authorize = '';
  await page.route('https://frbrbxekdfloaptyyghl.supabase.co/auth/v1/authorize**', (route) => {
    authorize = route.request().url();
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>login de Google</p>' });
  });
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'Cuenta' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(page.getByText('login de Google')).toBeVisible();
  const u = new URL(authorize);
  expect(u.searchParams.get('provider')).toBe('google');
  expect(u.searchParams.get('code_challenge')).toBeTruthy();
  expect(u.searchParams.get('redirect_to')).toBe('http://localhost:4173/');
});

test('Cuenta: al volver del login se ve el usuario y el progreso se sube a la nube', async ({ page }) => {
  const SB = 'https://frbrbxekdfloaptyyghl.supabase.co';
  const pushed: { tbl: string; key: string; user_id: string }[] = [];
  await page.route(`${SB}/auth/v1/authorize**`, (r) =>
    r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }),
  );
  await page.route(`${SB}/auth/v1/token**`, (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'test-token',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'r',
        user: {
          id: '00000000-0000-0000-0000-000000000001',
          aud: 'authenticated',
          email: 'luis@example.com',
          user_metadata: { full_name: 'Luis Prueba' },
        },
      }),
    }),
  );
  await page.route(`${SB}/rest/v1/progress**`, async (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    pushed.push(...(JSON.parse(r.request().postData() ?? '[]') as typeof pushed));
    return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
  });
  // algo de progreso local antes de iniciar sesión
  await page.goto('/#/dojo/T01');
  await page.getByRole('button', { name: 'Activar tema' }).click();
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await page.waitForURL(/authorize/);
  // vuelta de Google con el código (el verificador PKCE está en localStorage)
  await page.goto('/?code=test-code#/settings');
  await expect(page.getByText('Luis Prueba')).toBeVisible();
  await expect(page.getByText('Progreso guardado en la nube')).toBeVisible();
  expect(page.url()).not.toContain('code=');
  expect(pushed.some((p) => p.tbl === 'themes' && p.key === 'T01')).toBe(true);
  expect(pushed.some((p) => p.tbl === 'profile')).toBe(true);
  expect(pushed.every((p) => p.user_id === '00000000-0000-0000-0000-000000000001')).toBe(true);
});

test('Instalar: propone instalar la app con sus ventajas y «Ahora no» la pospone', async ({ page }) => {
  await page.goto('/');
  // simula el aviso nativo de Chrome (beforeinstallprompt)
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    e.prompt = async () => {};
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    dispatchEvent(e);
  });
  const dialog = page.getByRole('dialog', { name: 'Instala KimiGo' });
  await expect(dialog).toBeVisible({ timeout: 8000 });
  await expect(dialog).toContainText('Funciona sin conexión');
  await dialog.getByRole('button', { name: 'Ahora no' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForTimeout(5000);
  await expect(page.getByRole('dialog', { name: 'Instala KimiGo' })).toBeHidden(); // pospuesto 14 días
});

test('Exámenes por sección: bloqueado hasta completar los grupos; después, sin pistas', async ({ page }) => {
  await page.goto('/#/exam/kana'); // enlace antiguo → examen de hiragana
  await expect(page.getByRole('heading', { name: 'Examen de hiragana' })).toBeVisible();
  await expect(page.getByText('Examen bloqueado')).toBeVisible();
  await expect(page.getByText('0 de 16 grupos completados', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: /Continuar: あ い う え お/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Empezar/ })).toHaveCount(0);
  // completar todos los grupos de hiragana
  await page.evaluate(async () => {
    const groups = (await (await fetch('data/groups.json')).json()) as { id: string; script: string }[];
    await new Promise<void>((res, rej) => {
      const r = indexedDB.open('kimigo');
      r.onsuccess = () => {
        const tx = r.result.transaction('groups', 'readwrite');
        for (const g of groups.filter((x) => x.script === 'hira'))
          tx.objectStore('groups').put({ id: g.id, step: 99, done: true, best: 1, updated: Date.now() });
        tx.oncomplete = () => {
          r.result.close();
          res();
        };
        tx.onerror = () => rej(tx.error);
      };
    });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Empezar (20 preguntas)' }).click();
  await expect(page.getByText('1/20')).toBeVisible();
  await expect(page.getByRole('button', { name: /Pista/ })).toHaveCount(0);
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('button', { name: 'Empezar (20 preguntas)' })).toBeVisible();
  // en Fude: hiragana listo, katakana sigue bloqueado
  await page.goto('/#/fude');
  await page.getByRole('button', { name: /Hiragana/ }).click();
  await expect(page.getByRole('link', { name: /Examen de hiragana.*Listo para hacerlo/ })).toBeVisible();
});

test('Dōjō · Reto personal: el veredicto cambia con el tiempo y se guarda la meta', async ({ page }) => {
  await page.goto('/#/dojo/reto');
  await expect(page.getByText('Saludos y cortesía')).toBeVisible();
  await page.getByRole('button', { name: 'Definir mi meta' }).click();
  await page.getByText('Conversar con nativos').click();
  await page.getByRole('button', { name: '3 meses' }).click();
  await page.getByRole('radio', { name: '15 min' }).click();
  await expect(page.locator('.verdict.tooAmbitious')).toBeVisible();
  await page.getByRole('button', { name: '12 meses' }).click();
  await page.getByRole('radio', { name: '2.5 h' }).click();
  await expect(page.locator('.verdict.tooAmbitious')).toHaveCount(0);
  await page.getByRole('button', { name: 'Empezar el reto' }).click();
  await expect(page.getByRole('heading', { name: 'Conversar con nativos' })).toBeVisible();
  await page.goto('/#/dojo');
  await expect(page.locator('.mode-card.main')).toContainText('Conversar con nativos');
});

test('Dōjō · JLPT: prueba de nivel y simulacro N5 en modo práctica hasta los resultados', async ({ page }) => {
  await page.goto('/#/dojo/jlpt/N5/mock');
  await expect(page.getByRole('link', { name: 'Ir a la ruta N5' })).toBeVisible();
  // prueba de nivel: «No lo sé» en todo → empezar por el kana
  await page.goto('/#/dojo/jlpt/diagnostic');
  for (let i = 0; i < 15; i++) await page.getByRole('button', { name: 'No lo sé' }).click();
  await expect(page.getByRole('heading', { name: 'Empieza por el kana' })).toBeVisible();
  // con el nivel ya demostrado (n5Ready) el simulacro se abre sin hacer la ruta
  await page.evaluate(async () => {
    await new Promise<void>((res, rej) => {
      const r = indexedDB.open('kimigo');
      r.onsuccess = () => {
        const tx = r.result.transaction('profile', 'readwrite');
        const st = tx.objectStore('profile');
        const g = st.getAll();
        g.onsuccess = () => st.put({ ...g.result[0], jlpt: { placement: 'n5Ready', placedAt: Date.now() } });
        tx.oncomplete = () => {
          r.result.close();
          res();
        };
        tx.onerror = () => rej(tx.error);
      };
    });
  });
  await page.goto('/#/dojo/jlpt/N5/mock');
  await page.reload();
  await page.getByRole('radio', { name: /Práctica/ }).click();
  await page.getByRole('button', { name: 'Empezar el simulacro' }).click();
  await expect(page.getByText('Pregunta 1 de 21')).toBeVisible();
  await page.locator('.mock-opt').first().click();
  page.on('dialog', (d) => void d.accept());
  for (const n of [21, 22, 24]) {
    if (n !== 21) await page.getByRole('button', { name: 'Empezar esta parte' }).click();
    await page.getByRole('button', { name: `Pregunta ${n} de ${n}` }).click();
    await page.getByRole('button', { name: 'Terminar esta parte' }).click();
  }
  await expect(page.getByText(/Todavía no|¡Aprobado!/)).toBeVisible();
  await expect(page.getByText('/180').first()).toBeVisible();
});

test('Dōjō · Tema a medida (IA): pide iniciar sesión y una lección guardada se practica como una unidad', async ({
  page,
}) => {
  await page.goto('/#/dojo/ia');
  await expect(page.getByRole('button', { name: 'Iniciar sesión con Google' })).toBeVisible();
  const lesson = {
    id: 'e2e',
    topic: 'Pedir en un restaurante',
    level: 'N5',
    title: { es: 'En el restaurante', en: 'At the restaurant' },
    ja: '{店|みせ}で',
    situation: { es: 'Pides la comida.', en: 'You order food.' },
    words: ['みず', 'おちゃ', 'ごはん', 'にく', 'さかな'].map((k, i) => ({
      id: `w.ai.e2e.${i + 1}`,
      surface: k,
      kana: k,
      gloss: { es: `palabra ${i + 1}`, en: `word ${i + 1}` },
      pos: 'noun',
      themes: ['ai:e2e'],
      star: 1,
      source: 'curated',
    })),
    phrases: ['みずをください', 'おちゃをください', 'ごはんをください'].map((k, i) => ({
      id: `p.ai.e2e.${i + 1}`,
      ja: k + '。',
      kana: k,
      gloss: { es: `frase ${i + 1}`, en: `phrase ${i + 1}` },
      accepted: [],
      theme: 'ai:e2e',
      star: 1,
    })),
    dialogue: [
      { speaker: 'A', ja: 'いらっしゃいませ。', kana: 'いらっしゃいませ', gloss: { es: 'Bienvenido', en: 'Welcome' } },
      {
        speaker: 'B',
        ja: 'みずをください。',
        kana: 'みずをください',
        gloss: { es: 'Agua, por favor', en: 'Water, please' },
      },
    ],
    tips: [],
    lessons: [
      {
        id: 'L.ai.e2e.1',
        title: { es: 'Vocabulario', en: 'Vocabulary' },
        items: [1, 2, 3, 4, 5].map((n) => `w.ai.e2e.${n}`),
      },
      { id: 'L.ai.e2e.2', title: { es: 'Frases', en: 'Phrases' }, items: [1, 2, 3].map((n) => `p.ai.e2e.${n}`) },
    ],
    dropped: 0,
  };
  await page.evaluate(async (l) => {
    await new Promise<void>((res, rej) => {
      const r = indexedDB.open('kimigo');
      r.onsuccess = () => {
        const tx = r.result.transaction('ai', 'readwrite');
        tx.objectStore('ai').put({
          id: 'e2e',
          topic: l.topic,
          createdAt: Date.now(),
          lesson: l,
          done: [],
          updated: Date.now(),
        });
        tx.oncomplete = () => {
          r.result.close();
          res();
        };
        tx.onerror = () => rej(tx.error);
      };
    });
  }, lesson);
  await page.reload();
  await page.getByRole('link', { name: /En el restaurante/ }).click();
  await expect(page.getByRole('heading', { name: 'Diálogo' })).toBeVisible();
  await expect(page.locator('.unit[data-s="current"]')).toHaveCount(1);
  await page.getByRole('link', { name: 'Empezar' }).click();
  await page.locator('.player').waitFor();
  await playUnit(page);
  await expect(page.getByText(/¡Unidad superada!|Casi/)).toBeVisible();
});

test('KG-10: volver a un paso ya respondido en solo lectura, sin cambiar la nota', async ({ page }) => {
  await page.goto('/#/dojo/T02/L.T02.1/vocab');
  await page.locator('.player').waitFor();
  const back = page.getByRole('button', { name: 'Paso anterior' });
  await expect(back).toBeDisabled();
  const step = page.locator('.player-step:not(.review-step):not([hidden])');
  // avanza hasta responder la primera pregunta de elegir
  let chosen: string | undefined;
  for (let k = 0; k < 30 && !chosen; k++) {
    const option = step.locator('button.option:enabled').first();
    if (await option.isVisible()) {
      chosen = (await option.innerText()).trim();
      await option.click();
      break;
    }
    const cont = step.getByRole('button', { name: 'Continuar' });
    if (await cont.isVisible()) {
      // el botón sigue visible un instante mientras se guarda el paso
      await cont.click({ timeout: 2000 }).catch(() => {});
      continue;
    }
    if (await step.locator('.tiles button.tile:not(.used)').first().isVisible()) {
      while (await step.locator('.tiles button.tile:not(.used)').count())
        await step.locator('.tiles button.tile:not(.used)').first().click();
      await step
        .getByRole('button', { name: 'Comprobar' })
        .click({ timeout: 2000 })
        .catch(() => {});
      continue;
    }
    const input = step.locator('input.input');
    if (await input.isVisible()) {
      await input.fill('a');
      await step
        .getByRole('button', { name: 'Comprobar' })
        .click({ timeout: 2000 })
        .catch(() => {});
    }
  }
  expect(chosen).toBeTruthy();
  const verdict = (await step.locator('.footer-actions .feedback').innerText()).trim();
  const answeredAt = await page.locator('.player .top .small').innerText();
  await step.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.locator('.player .top .small')).not.toHaveText(answeredAt);
  const counter = await page.locator('.player .top .small').innerText();
  // atrás: la pregunta tal como quedó, sin poder cambiarla ni continuar
  await back.click();
  await expect(page.locator('.review-bar')).toContainText('solo lectura');
  await expect(page.locator('.player .top .small')).toHaveText(answeredAt);
  const review = page.locator('.review-step');
  await expect(review.locator('button.option:enabled')).toHaveCount(0);
  await expect(review.locator('button.option[data-state="right"]')).toHaveCount(1);
  await expect(review.locator('.footer-actions .feedback')).toHaveText(verdict);
  await expect(review.getByRole('button', { name: 'Continuar' })).toHaveCount(0);
  await expect(review.getByRole('button', { name: /Pista/ })).toHaveCount(0);
  if (verdict.startsWith('No')) await expect(review.locator('button.option[data-state="wrong"]')).toHaveText(chosen!);
  // vuelta al paso actual, en el mismo punto
  await page.getByRole('button', { name: /Volver al paso actual/ }).click();
  await expect(page.locator('.review-bar')).toHaveCount(0);
  await expect(page.locator('.player .top .small')).toHaveText(counter);
});
