// Proponer entrevista con libertad: además de los días que se sugieren de un
// toque, cualquier día del calendario y cualquier hora. Y los sugeridos ya no
// caen en festivo: con el reloj de las pruebas en el 9 de noviembre de 2026,
// antes el 1 de enero entraba en la lista de días propuestos.
const { test, expect, nuevaVentana, vaciarEmulador } = require('../apoyo/entorno');
const A = require('../apoyo/acciones');

const OFERTA = {
  titulo: 'Higienista dental', municipio: 'Girona', jornada: 'Completa · 40 h/semana',
  salarioMin: '22000', salarioMax: '26000', contrato: 'Indefinido',
  convenio: 'Convenio colectivo de clínicas dentales de la provincia',
  horario: ['Mañanas'], tareas: ['Higienes y mantenimientos'], proceso: ['Entrevista'], requisitos: 'Titulación',
};

test('La entrevista se puede poner cualquier día y a cualquier hora, y no en festivo', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'ordenador', 'basta con un tamaño de pantalla');
  test.setTimeout(300_000);
  await vaciarEmulador();

  const vc = await nuevaVentana(browser, testInfo), vp = await nuevaVentana(browser, testInfo);
  const c = vc.page, p = vp.page;

  await A.registrarClinica(c, 'dia-clinica@prueba.es');
  await A.configurarClinica(c);
  await A.publicarOferta(c, OFERTA);

  await A.registrarProfesional(p, 'dia-pro@prueba.es');
  await A.altaProfesional(p);
  await p.check('#t-consent');
  await p.getByRole('button', { name: 'Empezar el test' }).click();
  await A.contestarTestProfesional(p, { pesos: { D: 1, I: 3, S: 2, C: 4 } });
  await p.click('#tr-btn');
  await A.elegirComoTeVen(p, 'visible');
  await p.locator('#gu-next').waitFor();
  await p.evaluate(() => guiaCerrar());
  await p.evaluate(() => ir('ofertas'));
  await p.locator('.of-t', { hasText: /^Higienista dental$/ }).locator('visible=true').first().click();
  await p.getByRole('button', { name: 'Solicitar esta oferta' }).click();
  await p.waitForTimeout(2100);
  await p.click('#m-btn');
  await expect(p.getByText('Solicitud enviada').locator('visible=true').first()).toBeVisible();

  // La clínica abre el programador de la entrevista
  await c.evaluate(() => showScreen('portal'));
  await expect.poll(() => c.evaluate(() => (CERCO_candidaturas() || []).length), { timeout: 30_000 }).toBe(1);
  const id = await c.evaluate(() => CERCO_candidaturas()[0].id);
  await c.evaluate((x) => abrirFichaCandidato(x), id);
  await c.waitForTimeout(1500);
  await c.getByRole('button', { name: 'Invitar a entrevista' }).locator('visible=true').first().click();
  await expect(c.locator('#cita-dia-libre')).toBeVisible({ timeout: 20_000 });

  // 1. Ningún día sugerido cae en sábado, domingo ni festivo de toda España
  const malos = await c.evaluate(() => {
    const fijos = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
    return [...document.querySelectorAll('[onclick^="_citaSet(\'dia\'"]')].map((b) => {
      const d = new Date(b.getAttribute('onclick').match(/'dia','([^']+)'/)[1]);
      const mmdd = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      return { mmdd, finde: d.getDay() === 0 || d.getDay() === 6, festivo: fijos.includes(mmdd) };
    }).filter((x) => x.finde || x.festivo);
  });
  expect(malos).toEqual([]);

  // 2. Cualquier día del calendario: un sábado de dentro de un mes
  await c.fill('#cita-dia-libre', '2026-12-12');
  await expect(c.locator('#cita-dia-libre')).toHaveValue('2026-12-12');
  // avisa de que es fin de semana, pero deja seguir
  await expect(c.getByText(/cae en fin de semana/).locator('visible=true').first()).toBeVisible({ timeout: 10_000 });

  // 3. Y un festivo avisa de que lo es
  await c.fill('#cita-dia-libre', '2026-12-25');
  await expect(c.getByText(/es festivo en toda España/).locator('visible=true').first()).toBeVisible({ timeout: 10_000 });

  // 4. Cualquier hora, no solo en punto y media
  await c.fill('#cita-dia-libre', '2026-11-17');
  await c.fill('#cita-hora-libre', '16:45');
  await expect(c.locator('#cita-hora-libre')).toHaveValue('16:45');

  // 5. Y se envía con ese día y esa hora
  await c.locator('[onclick="_citaSet(\'modo\',\'clinica\')"]').click();
  await c.fill('#cita-lugar', 'C/ Nou 10, Girona');
  await c.click('#cita-ok');
  await expect.poll(() => c.evaluate((x) => {
    const k = (CERCO_candidaturas() || []).find((y) => y.id === x);
    return k && k.cita ? k.cita.fecha : '';
  }, id), { timeout: 30_000 }).toMatch(/^2026-11-17T/);

  // la hora se lee en el navegador, que es el que está en hora de Madrid
  const hm = await c.evaluate((x) => {
    const f = new Date((CERCO_candidaturas() || []).find((y) => y.id === x).cita.fecha);
    return [f.getHours(), f.getMinutes()];
  }, id);
  expect(hm).toEqual([16, 45]);

  expect(c.erroresPagina).toEqual([]);
  await vp.context.close();
  await vc.context.close();
});
