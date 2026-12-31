// «Te ayudo a presentarte»: con dos preguntas de un toque y lo que ya está en
// el perfil, salen tres versiones distintas del texto. Se elige una, se puede
// cambiar, y no se guarda sola.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

test('Presentarse: tres versiones con los datos del perfil, y se puede retocar', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'una sola vez: las dos pantallas comparten el emulador');
  test.setTimeout(300_000);
  await vaciarEmulador();

  const v = await nuevaVentana(browser, testInfo), p = v.page;
  await A.registrarProfesional(p, 'presentacion@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  // forma de trabajar: sale «Estable», que es la que se nombra en el texto
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 2, S: 4, C: 3 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  await p.evaluate(() => { ir('perfil'); editarPerfil(); altaPaso(2); });
  await expect(p.locator('#al-res')).toBeVisible({ timeout: 20_000 });
  const antes = await p.inputValue('#al-res');

  await p.getByRole('button', { name: 'Escríbelo con Seimian' }).locator('visible=true').first().click();
  await expect(p.locator('#pia-t')).toBeVisible();

  // sin contestar no escribe nada
  await p.click('#pia-btn');
  await expect(p.locator('#pia-err')).toContainText('Elige una opción');
  await expect(p.locator('.pia-v')).toHaveCount(0);

  await p.locator('#pia-g .chip', { hasText: 'Ver al paciente salir tranquilo' }).click();
  await p.locator('#pia-b .chip', { hasText: 'Un equipo estable' }).click();
  await p.fill('#pia-x', 'hablo inglés y catalán');
  await p.click('#pia-btn');

  const vs = p.locator('.pia-v');
  await expect(vs).toHaveCount(3);
  const textos = await vs.allTextContents();

  // 1. Las tres son distintas entre sí
  expect(new Set(textos).size).toBe(3);
  // 2. Y cada una cabe en el campo (400 caracteres)
  for (const t of textos) {
    const cuerpo = t.replace(/^(Cercana|Profesional|Corta)/, '');
    expect(cuerpo.length).toBeGreaterThan(60);
    expect(cuerpo.length).toBeLessThanOrEqual(400);
    expect(cuerpo).not.toMatch(/\.\./);
    expect(cuerpo).not.toMatch(/ \./);
    expect(cuerpo).not.toMatch(/con de |Llevo de /);
  }
  // 3. Las tres llevan el nombre de la etiqueta
  await expect(vs.nth(0).locator('.pia-n')).toHaveText('Cercana');
  await expect(vs.nth(1).locator('.pia-n')).toHaveText('Profesional');
  await expect(vs.nth(2).locator('.pia-n')).toHaveText('Corta');

  // 4. Usan lo que ya había en el perfil: profesión, lo que contestó, la clínica
  //    donde trabajó, un punto fuerte, su forma de trabajar y lo que escribió.
  const todo = textos.join(' ');
  expect(todo).toContain('igienista dental');
  expect(todo).toContain('entre 3 y 5 años');
  expect(todo).toContain('Clínica Sonrisa');
  expect(todo).toContain('paciente salir tranquilo');
  expect(todo).toContain('equipo estable');
  expect(todo.toLowerCase()).toContain('hablo inglés y catalán');
  expect(todo).toContain('paciencia y la constancia');   // su forma de trabajar (Estable)
  expect(todo).toContain('Salt');
  // nunca se dice que lo escriba una máquina
  expect(todo).not.toMatch(/\bIA\b|inteligencia artificial/i);

  // 5. Elige una: va al recuadro, no se guarda sola, y se puede cambiar
  await vs.nth(1).click();
  await expect(p.locator('#pia-t')).toHaveCount(0);
  const puesto = await p.inputValue('#al-res');
  expect(puesto).toBe(textos[1].replace(/^Profesional/, ''));
  expect(puesto).not.toBe(antes);
  expect(await p.locator('#al-res-n').textContent()).toBe(String(puesto.length));
  // lo que hay guardado todavía es lo de antes
  expect(await p.evaluate(() => (S.perfil || {}).resumen)).toBe(antes);

  await p.fill('#al-res', puesto + ' Y me encanta la ortodoncia.');
  await p.click('#al-btn2');
  await expect.poll(() => p.evaluate(() => (S.perfil || {}).resumen), { timeout: 30_000 })
    .toContain('Y me encanta la ortodoncia.');

  expect(p.erroresPagina).toEqual([]);
  await v.context.close();
});
