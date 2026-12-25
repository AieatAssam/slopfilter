import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/extension';

const icon = new URL('../../public/icons/icon-128.png', import.meta.url);

test('the packaged credential reader runs under the extension policy', async ({
  context,
  extensionId,
}) => {
  const body = await readFile(icon);
  await context.route('https://pbs.twimg.com/**', (route) =>
    route.fulfill({
      body,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/offscreen/offscreen.html`);
  const worker = context.serviceWorkers()[0];
  if (!worker) throw new Error('no service worker');

  const response = await worker.evaluate(() =>
    chrome.runtime.sendMessage({
      type: 'score-batch-request',
      requestId: 'provenance',
      fixtureProvenance: true,
      posts: [
        {
          id: 'provenance-post',
          permalink: null,
          text: 'A post with one image.',
          postedAt: null,
          author: { handle: '@account01', displayName: 'Account', profileUrl: null },
          engagement: { replies: null, reposts: null, likes: null, views: null },
          imageUrls: ['https://pbs.twimg.com/media/unsigned.png'],
          hasVideo: false,
        },
      ],
    }),
  );

  // A reader that failed to start reports the image as unreadable, not as lacking a manifest.
  expect(response.results[0].signals[0]).toMatchObject({
    layerId: 'provenance',
    ok: true,
    detail: { values: { imageCount: 1, withoutManifest: 1, unreadable: 0 } },
  });
});
