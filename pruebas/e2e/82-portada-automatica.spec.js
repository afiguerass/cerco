// Al subir o grabar el vídeo, la portada se pone sola con un fotograma del
// propio vídeo. Antes solo se ponía si pasabas por el editor, y quien subía el
// vídeo y ya está salía con un recuadro negro en «Buscar talento».
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

test('La portada del vídeo se pone sola al subirlo', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(300_000);
  await vaciarEmulador();

  const v = await nuevaVentana(browser, testInfo), p = v.page;
  await A.registrarProfesional(p, 'portada-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());

  await p.evaluate(() => ir('perfil'));
  await p.getByRole('button', { name: 'Grabar' }).first().click();
  await expect(p.locator('#gv-sub')).toBeVisible();
  await p.locator('input[onchange^="subirVideoArchivo"]').setInputFiles(A.archivo('video-vertical.webm'));
  await expect(p.locator('#gv-usar')).toBeVisible({ timeout: 60_000 });

  // Se sube sin pasar por el editor
  await p.click('#gv-usar');
  await expect(p.getByText(/Ver mi vídeo/)).toBeVisible({ timeout: 90_000 });
  await expect.poll(() => p.evaluate(() => ((S.perfil || {}).video || {}).n || 0), { timeout: 30_000 })
    .toBeGreaterThan(0);

  // Hay portada, y es una imagen de verdad
  const vid = await p.evaluate(() => (S.perfil || {}).video || {});
  expect(vid.poster).toMatch(/^data:image\/jpeg;base64,/);
  expect(vid.poster.length).toBeGreaterThan(2000);
  expect(typeof vid.posterT).toBe('number');

  // No es un recuadro negro: tiene color y no todos los píxeles son iguales
  const luz = await p.evaluate((d) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = 40; c.height = 40;
      const x = c.getContext('2d');
      x.drawImage(im, 0, 0, 40, 40);
      const px = x.getImageData(0, 0, 40, 40).data;
      let suma = 0, min = 255, max = 0;
      for (let i = 0; i < px.length; i += 4) {
        const g = (px[i] + px[i + 1] + px[i + 2]) / 3;
        suma += g; if (g < min) min = g; if (g > max) max = g;
      }
      ok({ media: suma / (px.length / 4), min, max });
    };
    im.onerror = () => ok(null);
    im.src = d;
  }), vid.poster);
  expect(luz).not.toBeNull();
  expect(luz.media).toBeGreaterThan(12);      // no está todo negro
  expect(luz.max - luz.min).toBeGreaterThan(25); // y no es un color plano

  // Y se ve en el perfil, con su etiqueta
  await expect(p.locator('#pf-vid')).toHaveClass(/con-portada/);
  await expect(p.getByText('Portada que ve la clínica').locator('visible=true').first()).toBeVisible();

  expect(p.erroresPagina).toEqual([]);
  await v.context.close();
});
