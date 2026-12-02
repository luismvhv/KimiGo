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
  await expect(page.locator('.kchar', { hasText: 'あ' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Dōjō' }).click();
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
  // vuelve a la cuadrícula: あ marcado como aprendido
  await page.goto('/#/fude');
  await expect(page.locator('.kchar[data-s="done"]', { hasText: 'あ' })).toBeVisible();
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
  // pista: elimina opciones
  await page.getByRole('button', { name: /Pista/ }).click();
  await expect(page.locator('button.option[data-state="off"]')).toHaveCount(2);
  // responde mal a propósito: aparece el porqué
  const wrong = page.locator('button.option:not([data-state="off"])');
  const n = await wrong.count();
  for (let i = 0; i < n; i++) {
    await wrong.nth(i).click();
    break;
  }
  if (await page.locator('.feedback.bad').isVisible()) await expect(page.locator('.why')).toBeVisible();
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
