import { test, expect, type Page } from '@playwright/test';
async function begin(page: Page) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Measure my pulse' }).click();
    await page.getByRole('button', { name: 'Ready to measure' }).click();
}
test('no measurement or camera permission before explicit action', async ({ page }) => {
    await page.addInitScript(() => {
        let calls = 0;
        Object.defineProperty(window, 'cameraCalls', { get: () => calls });
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () => {
                calls++;
                return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
            } });
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'See your heartbeat.' })).toBeVisible();
    await page.getByRole('button', { name: 'Measure my pulse' }).click();
    expect(await page.evaluate(() => Reflect.get(window, 'cameraCalls'))).toBe(0);
    await page.getByRole('button', { name: 'Ready to measure' }).click();
    await expect(page.getByRole('alert')).toContainText('permission denied');
});
test('unsupported browser', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined }));
    await begin(page);
    await expect(page.getByRole('alert')).toContainText('HTTPS');
});
test('cancel pending permission', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () => new Promise(() => {
        }) }));
    await begin(page);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Measurement cancelled' })).toBeVisible();
});
test('permission prompt visibility is tolerated, pagehide cancels', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () => new Promise(() => {
        }) }));
    await begin(page);
    await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await expect(page.getByRole('alert')).toContainText('page was hidden');
});
test('language switching and local data deletion', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pc-history', JSON.stringify([{ bpm: 72, date: '2026-12-17T00:00:00Z', quality: .8 }])));
    await page.goto('/');
    await page.getByRole('button', { name: 'Switch language' }).click();
    await expect(page.getByRole('heading', { name: 'നിങ്ങളുടെ ഹൃദയമിടിപ്പ് കാണാം.' })).toBeVisible();
    await page.getByRole('button', { name: 'Switch language' }).click();
    await page.getByRole('button', { name: 'About', exact: true }).click();
    await expect(page.getByText('72 BPM')).toBeVisible();
    await page.getByRole('button', { name: 'Delete saved data' }).click();
    await expect(page.getByText('No saved results')).toBeVisible();
});
// Test-only canvas stream. Never included in the product bundle.
async function opticalMock(page: Page, flat = false) {
    await page.addInitScript(({ flat }) => {
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => {
                const c = document.createElement('canvas');
                c.width = 64;
                c.height = 64;
                const ctx = c.getContext('2d')!;
                const start = performance.now();
                const paint = () => {
                    const p = flat ? 0 : Math.sin((performance.now() - start) / 1000 * 2 * Math.PI * 1.2);
                    ctx.fillStyle = `rgb(${Math.round(160 + 5 * p)},${Math.round(83 + 6 * p)},${Math.round(42 + 4 * p)})`;
                    ctx.fillRect(0, 0, 64, 64);
                };
                paint();
                const timer = setInterval(paint, 33);
                const stream = c.captureStream(30);
                const track = stream.getVideoTracks()[0];
                const stop = track.stop.bind(track);
                track.stop = () => {
                    clearInterval(timer);
                    stop();
                };
                return stream;
            } });
    }, { flat });
}
test('no torch guidance and successful real pipeline using test-only stream', async ({ page }) => {
    await opticalMock(page);
    await begin(page);
    await expect(page.getByText(/Flashlight control unavailable/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Estimated pulse rate' })).toBeVisible({ timeout: 45000 });
    await expect(page.getByText('Measurement complete')).toBeVisible();
    await page.getByRole('button', { name: 'Save locally' }).click();
    await expect(page.getByRole('button', { name: 'Saved on this device' })).toBeDisabled();
    await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }));
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Share result' }).click()]);
    expect(download.suggestedFilename()).toBe('pulsecheck-story.png');
});
test('flat signal cannot show a result', async ({ page }) => {
    await opticalMock(page, true);
    await begin(page);
    await expect(page.getByText(/Flashlight control unavailable/)).toBeVisible();
    await page.waitForTimeout(11000);
    await expect(page.getByRole('heading', { name: 'Estimated pulse rate' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
});

// Verify the watchdog can recover when frame callbacks are supported but do not fire.
test('stalled video callbacks fall back to the current video timeline', async ({ page }) => {
    await opticalMock(page);
    await page.addInitScript(() => {
        HTMLVideoElement.prototype.requestVideoFrameCallback = () => 1;
        HTMLVideoElement.prototype.cancelVideoFrameCallback = () => {};
    });
    await begin(page);
    await expect(page.locator('video[aria-label]')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Estimated pulse rate' })).toBeVisible({ timeout: 55000 });
});

// The countdown should take focus exactly once after a real acquisition lock.
test('signal lock brings the countdown and live preview into view once', async ({ page }) => {
    await opticalMock(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
        const original = Element.prototype.scrollIntoView;
        let count = 0;
        Object.defineProperty(window, 'countdownScrolls', { get: () => count });
        Element.prototype.scrollIntoView = function (options) {
            if (this.getAttribute('data-testid') === 'measurement-stack') count++;
            original.call(this, options);
        };
    });
    await begin(page);
    await page.getByRole('button', { name: 'Continue without flashlight (test only)' }).click();
    const assistant = page.getByTestId('compact-assistant');
    await expect(assistant).toBeVisible();
    await expect(assistant.locator('dt')).toHaveCount(3);
    const panel = page.getByTestId('countdown-panel');
    await expect(panel.getByRole('heading', { name: 'Hold still.' })).toBeVisible({ timeout: 25000 });
    await expect(assistant.locator('dd').last()).toHaveText('Locked');
    await expect(page.locator('.compact-help')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'countdownScrolls'))).toBe(1);
    await expect(panel).toBeInViewport({ ratio: 0.75 });
    await expect(page.locator('video[aria-label]')).toBeInViewport();
    const digits = panel.locator('.ring-content strong');
    const before = Number(await digits.textContent());
    await expect.poll(async () => Number(await digits.textContent()), { timeout: 8000 }).toBeLessThan(before);
    expect(await page.evaluate(() => Reflect.get(window, 'countdownScrolls'))).toBe(1);
    await panel.getByRole('button', { name: 'Stop measurement' }).click();
    await expect(page.getByRole('heading', { name: 'Measurement cancelled' })).toBeVisible();
});
