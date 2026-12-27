import { expect, test, type Page } from '@playwright/test';

const PASSPHRASE = 'a long test passphrase';
const NOTE = 'SECRET-NOTE';

async function setUp(page: Page, passphrase: string | null) {
  await page.goto('/');
  await page.getByRole('button', { name: 'فتح الملف' }).click();
  const next = page.getByRole('button', { name: 'التالي' });
  await page.getByLabel('الاسم').fill('Test');
  await next.click();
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

test('a second tab cannot open the same data', async ({ page, context }) => {
  await setUp(page, null);
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText('الملف مفتوح بتبويب ثاني')).toBeVisible();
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
