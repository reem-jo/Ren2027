import { expect, test, type Page } from '@playwright/test';

const PASSPHRASE = 'a long test passphrase';
const NOTE = 'SECRET-NOTE';

async function setUp(page: Page, passphrase: string | null) {
  await page.goto('/');
  await page.getByRole('button', { name: 'فتح الملف' }).click();
  const next = page.getByRole('button', { name: 'التالي' });
  await page.getByRole('button', { name: 'قراءة كتب أكثر' }).click();
  for (let i = 0; i < 6; i++) await next.click();
  if (passphrase) {
    await page.getByLabel('عبارة المرور').fill(passphrase);
    await page.getByLabel('تأكيد العبارة').fill(passphrase);
    await page.getByRole('button', { name: 'تشفير وفتح الملف' }).click();
  } else {
    await page.getByRole('button', { name: 'متابعة بدون قفل' }).click();
  }
  await expect(page.locator('.pin')).toHaveCount(3);
}

const note = (page: Page) => page.getByLabel('ملاحظات التحقيق');
const isSaved = (page: Page) => expect(page.locator('.status.saved')).toBeVisible();

async function writeNote(page: Page) {
  await note(page).fill(NOTE);
  await note(page).blur();
  await expect(page.locator('.status.saving')).toBeVisible();
  await isSaved(page);
}

async function unlock(page: Page, passphrase: string) {
  await page.getByLabel('عبارة المرور').fill(passphrase);
  await page.getByRole('button', { name: 'فتح القفل' }).click();
}

const storedRecord = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const request = indexedDB.open('ren-2027');
        request.onsuccess = () => {
          const read = request.result.transaction('vault').objectStore('vault').get('state');
          read.onsuccess = () => resolve(JSON.stringify(read.result) ?? '');
        };
      }),
  );

test('a day survives a reload, encrypted, and opens only with the right passphrase', async ({ page }) => {
  await setUp(page, PASSPHRASE);
  await page.locator('.pin').first().click();
  await writeNote(page);
  expect(await storedRecord(page)).toContain('"enc":true');
  expect(await storedRecord(page)).not.toContain(NOTE);

  await page.reload();
  await unlock(page, 'wrong passphrase');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('.pin')).toHaveCount(0);

  await unlock(page, PASSPHRASE);
  await expect(note(page)).toHaveValue(NOTE);
  await expect(page.locator('.pin[aria-checked="true"]')).toHaveCount(1);
});

test('the window opened last takes over, and nothing typed in the first is lost', async ({
  page,
  context,
}) => {
  await setUp(page, null);
  await note(page).fill(NOTE);
  const second = await context.newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'فتح الملف' }).click();
  await expect(note(second)).toHaveValue(NOTE);
  await expect(page.getByText('الملف انفتح بمكان ثاني')).toBeVisible();
  await expect(note(page)).toHaveCount(0);

  await second.locator('.pin').first().click();
  await page.getByRole('button', { name: 'متابعة من هون' }).click();
  await page.getByRole('button', { name: 'فتح الملف' }).click();
  await expect(page.locator('.pin[aria-checked="true"]')).toHaveCount(1);
  await expect(second.getByText('الملف انفتح بمكان ثاني')).toBeVisible();
});

test('a window that was asleep cannot overwrite newer data', async ({ page, context }) => {
  await setUp(page, null);
  // Another window claimed the planner while this one was not running.
  await page.evaluate(() => localStorage.setItem('ren-owner', 'another-window'));
  await note(page).fill('OLD');
  await note(page).blur();
  await expect(page.locator('.status.failed')).toBeVisible();
  const second = await context.newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'فتح الملف' }).click();
  await expect(note(second)).toHaveValue('');
});

test('a backup is encrypted and restores after a full wipe', async ({ page }) => {
  await setUp(page, null);
  await writeNote(page);
  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.getByRole('button', { name: 'تحميل نسخة' }).click();
  await page.getByLabel('عبارة المرور').fill(PASSPHRASE);
  await page.getByLabel('تأكيد العبارة').fill(PASSPHRASE);
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'تشفير وتحميل' }).click();
  const file = await (await waiting).path();

  await page.getByLabel('كلمة التأكيد').fill('حذف');
  await page.getByRole('button', { name: 'مسح نهائي' }).click();
  await expect(page.getByRole('button', { name: 'فتح الملف' })).toBeVisible();
  expect(await storedRecord(page)).toBe('');

  await setUp(page, null);
  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByLabel('عبارة المرور').fill(PASSPHRASE);
  await page.getByRole('button', { name: 'استبدال واستعادة' }).click();
  await expect(page.getByText('رجعت النسخة.')).toBeVisible();
  await page.getByRole('button', { name: 'اليوم', exact: true }).click();
  await expect(note(page)).toHaveValue(NOTE);
});

test('the page cannot send data anywhere', async ({ page }) => {
  await setUp(page, null);
  const result = await page.evaluate(() =>
    fetch('https://example.com').then(
      () => 'sent',
      () => 'blocked',
    ),
  );
  expect(result).toBe('blocked');
});

test('it opens offline after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'فتح الملف' })).toBeVisible();
});

/** A small real JPEG, made in the browser, with a recognisable comment inside. */
async function photo(page: Page) {
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const draw = canvas.getContext('2d')!;
    draw.fillStyle = '#c33';
    draw.fillRect(0, 0, 320, 240);
    const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), 'image/jpeg'));
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  const comment = Buffer.from('GPS-31.95-35.91');
  const segment = Buffer.concat([Buffer.from([0xff, 0xfe, 0, comment.length + 2]), comment]);
  const buffer = Buffer.concat([Buffer.from(bytes.slice(0, 2)), segment, Buffer.from(bytes.slice(2))]);
  return { name: 'photo.jpg', mimeType: 'image/jpeg', buffer };
}

const everything = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<[string, unknown][]>((resolve) => {
        const request = indexedDB.open('ren-2027');
        request.onsuccess = () => {
          const store = request.result.transaction('vault').objectStore('vault');
          const names = store.getAllKeys();
          const values = store.getAll();
          values.onsuccess = () => resolve(names.result.map((n, i) => [String(n), values.result[i]]));
        };
      }),
  );

const openBoard = (page: Page) => page.getByRole('button', { name: 'اللوحة', exact: true }).click();
const pieces = (page: Page) => page.locator('[data-item]');
const strings = (page: Page) => page.locator('.strings path:not(.shadow)');

async function addPhotos(page: Page, count: number) {
  const file = await photo(page);
  await page.locator('input[type="file"]').setInputFiles(Array(count).fill(file));
  await expect(page.locator('.picture img')).toHaveCount(count);
}

test('board photos are stripped of metadata, encrypted, and survive a new passphrase', async ({ page }) => {
  await setUp(page, PASSPHRASE);
  await openBoard(page);
  await addPhotos(page, 2);
  const shown = await page.locator('.picture img').first().getAttribute('src');
  expect(Buffer.from(shown!.split(',')[1]!, 'base64').toString('latin1')).not.toContain('GPS-');

  await expect.poll(async () => (await everything(page)).length).toBe(3);
  for (const [, value] of await everything(page)) expect(value).toMatchObject({ enc: true });

  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.getByRole('button', { name: 'تغيير عبارة المرور' }).click();
  await page.getByLabel('عبارة المرور').fill(PASSPHRASE);
  await page.getByRole('button', { name: 'متابعة' }).click();
  await page.getByLabel('تأكيد العبارة').fill('another passphrase'); // only the second form has this field
  await page.getByLabel('عبارة المرور').fill('another passphrase');
  await page.getByRole('button', { name: 'تشفير', exact: true }).click();
  await expect(page.getByText('تم التشفير.')).toBeVisible();

  await page.reload();
  await unlock(page, 'another passphrase');
  await openBoard(page);
  await expect(page.locator('.picture img')).toHaveCount(2);
});

test('pieces can be dragged, tied, untied, arranged, deleted and brought back', async ({ page }) => {
  await setUp(page, null);
  await openBoard(page);
  await addPhotos(page, 3);

  const first = pieces(page).first();
  const before = (await first.boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 60, before.y + before.height / 2 + 90, { steps: 6 });
  await page.mouse.up();
  expect((await first.boundingBox())!.y).toBeGreaterThan(before.y + 60);

  await page.getByRole('button', { name: 'خيط أحمر' }).click();
  await pieces(page).nth(1).click();
  await pieces(page).nth(2).click();
  await expect(strings(page)).toHaveCount(1);
  await pieces(page).nth(2).click();
  await pieces(page).nth(1).click();
  await expect(strings(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'خيط أحمر' }).click();

  await page.getByRole('button', { name: 'ترتيب' }).click();
  await expect(strings(page)).toHaveCount(2);

  await pieces(page).first().click();
  await page.getByLabel('النص').fill('دليل');
  await page.getByRole('button', { name: 'حذف', exact: true }).click();
  await expect(pieces(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'تراجع' }).click();
  await expect(page.locator('.picture img')).toHaveCount(3);
});

test('a backup carries the board and its photos', async ({ page }) => {
  await setUp(page, null);
  await openBoard(page);
  await addPhotos(page, 1);
  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.getByRole('button', { name: 'تحميل نسخة' }).click();
  await page.getByLabel('عبارة المرور').fill(PASSPHRASE);
  await page.getByLabel('تأكيد العبارة').fill(PASSPHRASE);
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'تشفير وتحميل' }).click();
  const file = await (await waiting).path();
  await page.getByLabel('كلمة التأكيد').fill('حذف');
  await page.getByRole('button', { name: 'مسح نهائي' }).click();
  await expect(page.getByRole('button', { name: 'فتح الملف' })).toBeVisible();

  await setUp(page, null);
  await page.getByRole('button', { name: 'الإعدادات' }).click();
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByLabel('عبارة المرور').fill(PASSPHRASE);
  await page.getByRole('button', { name: 'استبدال واستعادة' }).click();
  await expect(page.getByText('رجعت النسخة.')).toBeVisible();
  await openBoard(page);
  await expect(page.locator('.picture img')).toHaveCount(1);
});

test('a deleted photo is gone from the device after the next opening', async ({ page }) => {
  await setUp(page, null);
  await openBoard(page);
  await addPhotos(page, 1);
  await pieces(page).first().click();
  await page.getByRole('button', { name: 'حذف', exact: true }).click();
  await expect(pieces(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await page.reload();
  await expect.poll(async () => (await everything(page)).map(([name]) => name)).toEqual(['state']);
});

test('the cover button closes the file and keeps what was typed', async ({ page }) => {
  await setUp(page, null);
  await note(page).fill(NOTE);
  await page.getByRole('button', { name: 'الغلاف' }).click();
  await expect(page.locator('.pin')).toHaveCount(0);
  await page.getByRole('button', { name: 'فتح الملف' }).click();
  await expect(note(page)).toHaveValue(NOTE);
});

test('a sleeping window that does not answer cannot keep the planner closed', async ({ page, context }) => {
  // Holds the lock and never replies, like a browser tab frozen by the phone.
  await page.goto('/manifest.webmanifest');
  await page.evaluate(() => {
    void navigator.locks.request('ren-2027', () => new Promise(() => {})).catch(() => undefined);
  });
  const app = await context.newPage();
  await setUp(app, null);
});
