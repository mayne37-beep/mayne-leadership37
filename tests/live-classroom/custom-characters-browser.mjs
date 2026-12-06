import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const publicDir = resolve(fileURLToPath(new URL('../../public', import.meta.url)));
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  if (req.url === '/api/live-classroom') {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"configured":true}');
    return;
  }
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(publicDir, '.' + pathname);
  if (!file.startsWith(publicDir + sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});

const production = process.env.CHARACTER_STUDIO_URL;
let browser;
try {
  if (!production) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = production || 'http://127.0.0.1:' + server.address().port;
  const proxy = production && process.env.HTTPS_PROXY;
  browser = await chromium.launch({
    executablePath: process.env.CHARACTER_TEST_CHROMIUM || undefined,
    ...(proxy ? { proxy: { server: proxy } } : {}),
    args: ['--no-sandbox', '--enable-webgl', '--enable-unsafe-swiftshader'],
  });
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1220, height: 850 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  function button(name) { return page.getByRole('button', { name, exact: true }); }
  const gallery = page.getByRole('group', { name: 'Choose a character', exact: true });
  await page.goto(base + '/live-classroom.html?verify=custom-library');
  await button('Character Studio').click();
  await button('Upload character').waitFor();
  await button('Delete characters').click();
  await page.getByText('Characters you create or upload will appear here.').waitFor();
  await button('Back to studio').click();
  await button('Create image').click();
  await page.getByLabel('Character name', { exact: true }).fill('Casey Rivera');
  await page.getByLabel('Character role', { exact: true }).fill('Team Coach');
  await page.getByLabel('Hairstyle', { exact: true }).selectOption('Curly');
  await page.getByLabel('Clothing color', { exact: true }).selectOption({ label: 'Teal' });
  await page.getByLabel('Accessories', { exact: true }).selectOption('Glasses');
  const download = page.waitForEvent('download');
  await button('Download PNG').click();
  const portrait = await download;
  const imageFile = Buffer.from(await readFile(await portrait.path()));
  assert.equal(imageFile.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  await button('Add character').click();
  await gallery.getByRole('button', { name: 'Casey Rivera Team Coach', exact: true }).waitFor();

  const input = page.getByLabel('Upload character image', { exact: true });
  await input.setInputFiles({ name: 'invalid.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await page.getByRole('alert').filter({ hasText: /PNG, JPG, or WebP/ }).waitFor();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Upload character').click()]);
  await chooser.setFiles({ name: 'Robin.png', mimeType: 'image/png', buffer: imageFile });
  await page.getByRole('heading', { name: 'Align the face' }).waitFor();
  const target = page.getByRole('button', { name: 'Place left eye marker' });
  await target.click({ position: { x: (await target.boundingBox()).width * .43,
    y: (await target.boundingBox()).height * .45 } });
  await page.getByRole('button', { name: 'Place right eye marker' }).press('ArrowLeft');
  await page.getByRole('button', { name: '3 Mouth', exact: true }).click();
  await page.getByRole('button', { name: 'Place mouth marker' }).press('ArrowDown');
  await button('Add character').click();
  const robin = gallery.getByRole('button', { name: 'Robin Role-play character', exact: true });
  await robin.waitFor();
  await button('See sample motion').click();
  await page.getByText('Sample animation', { exact: true }).waitFor();
  const animated = page.getByLabel('Animated character preview');
  await animated.waitFor();
  await page.waitForFunction(() => document.querySelector('video[aria-label="Animated character preview"]')?.readyState >= 2);
  await button('Motion and framing').click();
  assert.equal(await page.getByLabel('Track arms and hands').count(), 0);

  await page.reload();
  await button('Character Studio').click();
  await button('My Characters').click();
  assert.equal(await robin.getAttribute('aria-pressed'), 'true');
  await gallery.getByRole('button', { name: 'Delete Robin', exact: true }).click();
  const confirmation = gallery.getByRole('group', { name: 'Confirm deleting Robin', exact: true });
  await confirmation.waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Delete custom characters' }).count(), 0);
  await gallery.getByRole('button', { name: 'Casey Rivera Team Coach' }).waitFor();
  await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
  await robin.waitFor();
  await gallery.getByRole('button', { name: 'Delete Robin', exact: true }).click();
  await confirmation.getByRole('button', { name: 'Delete now', exact: true }).click();
  await page.getByText('Robin was deleted.').waitFor();
  assert.equal(await robin.count(), 0);
  await gallery.getByRole('button', { name: 'Casey Rivera Team Coach' }).waitFor();
  assert.equal(await page.getByLabel('Quick-switch partner').getByRole('option', { name: 'Robin (My Characters)' }).count(), 0);
  await page.reload();
  await button('Character Studio').click();
  await button('My Characters').click();
  await gallery.getByRole('button', { name: 'Casey Rivera Team Coach' }).waitFor();
  assert.equal(await robin.count(), 0);
  await page.setViewportSize({ width: 390, height: 820 });
  await button('Create image').click();
  const dialog = await page.getByRole('dialog').boundingBox();
  assert(dialog.x >= 0 && dialog.x + dialog.width <= 392);
  assert.deepEqual(errors, []);
  const mobile = await browser.newContext({ viewport: { width: 360, height: 715 }, isMobile: true, hasTouch: true });
  const phone = await mobile.newPage();
  await phone.goto(base + '/live-classroom.html?studio=characters');
  const studio = phone.getByRole('dialog', { name: 'Mayne Character Studio' });
  await studio.waitFor();
  const preview = studio.locator('.character-preview');
  const toolbar = studio.getByRole('group', { name: 'Manage your characters' });
  const deleteButton = toolbar.getByRole('button', { name: 'Delete characters', exact: true });
  assert.equal(await toolbar.getByRole('button').first().textContent(), 'Delete characters');
  assert.equal(await deleteButton.evaluate(button => getComputedStyle(button).backgroundColor), 'rgb(179, 38, 53)');
  for (const label of ['Upload character', 'Create image', 'Delete characters']) {
    const control = studio.getByRole('button', { name: label, exact: true });
    const bounds = await control.boundingBox();
    assert(bounds && bounds.y >= 0 && bounds.y + bounds.height <= (await preview.boundingBox()).y, label);
  }
  async function addPhonePortrait(name) {
    const [mobileChooser] = await Promise.all([
      phone.waitForEvent('filechooser'), studio.getByRole('button', { name: 'Upload character', exact: true }).tap(),
    ]);
    await mobileChooser.setFiles({ name: name + '.png', mimeType: 'image/png', buffer: imageFile });
    await studio.getByRole('heading', { name: 'Align the face' }).waitFor();
    await studio.getByRole('button', { name: 'Add character', exact: true }).tap();
    await studio.getByText(name + ' was added to My Characters.').waitFor();
  }

  await addPhonePortrait('Phone portrait');
  const phoneGallery = studio.getByRole('group', { name: 'Choose a character', exact: true });
  await phoneGallery.getByRole('button', { name: 'Delete Phone portrait', exact: true }).tap();
  const cardConfirm = phoneGallery.getByRole('group', { name: 'Confirm deleting Phone portrait' });
  const deleteNow = cardConfirm.getByRole('button', { name: 'Delete now', exact: true });
  await deleteNow.waitFor();
  const action = await deleteNow.boundingBox();
  assert(action.y >= 0 && action.y + action.height <= 715);
  await deleteNow.tap();
  await studio.getByText('Phone portrait was deleted.').waitFor();
  assert.equal(await studio.getByRole('heading', { name: 'Delete custom characters' }).count(), 0);

  await addPhonePortrait('Second portrait');
  await studio.getByRole('button', { name: 'Delete characters', exact: true }).tap();
  const list = studio.getByRole('list');
  const row = list.getByRole('listitem').filter({ hasText: 'Second portrait' });
  await row.getByRole('button', { name: 'Delete Second portrait', exact: true }).tap();
  const rowConfirm = row.getByRole('group', { name: 'Confirm deleting Second portrait' });
  await rowConfirm.getByRole('button', { name: 'Delete now', exact: true }).tap();
  await studio.getByText('Second portrait was deleted.').waitFor();
  assert.equal(await row.count(), 0);
  await studio.getByRole('heading', { name: 'Delete custom characters' }).waitFor();
  await mobile.close();

  console.log('Character creation, upload, animation and deletion passed. Desktop and mobile verify inline confirmation and removal in the original card or list row.');
} finally {
  await browser?.close();
  if (server.listening) await new Promise(resolve => server.close(resolve));
}
