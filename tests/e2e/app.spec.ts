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

test('Dōjō: completa una lección de T01 de principio a fin', async ({ page }) => {
  await page.goto('/#/dojo/T01');
  await page.getByRole('button', { name: 'Activar tema' }).click();
  await page.getByRole('link', { name: /Saludar a cualquier hora/ }).click();
  for (let step = 0; step < 80; step++) {
    if (await page.getByText('Lección completada').isVisible()) break;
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
    const tile = page.locator('.tiles button.tile:not(.used)').first();
    if (await tile.isVisible()) {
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
  await expect(page.getByText('Lección completada')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.locator('.item', { hasText: 'Saludar a cualquier hora' }).locator('.ico')).toHaveText('🟡');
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
