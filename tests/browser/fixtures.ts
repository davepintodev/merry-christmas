// The shared test for every browser spec: any console.error, uncaught page error or HTTP response of 400 or more,
// on any page the test opens (its own `page`, or one from `browser.newContext()` / `browser.newPage()`), fails it.
// A test that breaks something on purpose names what it expects with `allowProblem(/pattern/)`, or a whole file
// with `test.use({ allowedProblems: [/pattern/] })`. Each problem is a line such as `console.error: <text> (<url>)`,
// `pageerror: <message>` or `HTTP 404: <url>`.
import { type BrowserContext, test as base, type Page } from '@playwright/test';

export type { Browser, BrowserContext, CDPSession, Page, Request, Route } from '@playwright/test';
export { expect } from '@playwright/test';

type Fixtures = {
  allowedProblems: RegExp[];
  /** Lets this test's problems matching `pattern` pass. */
  allowProblem: (pattern: RegExp) => void;
};

export const test = base.extend<Fixtures>({
  allowedProblems: [[], { option: true }],
  allowProblem: [
    async ({ allowedProblems, browser, context }, use, testInfo) => {
      const problems: string[] = [];
      const allowed = [...allowedProblems];
      const watchPage = (page: Page) => {
        page.on('console', (msg) => {
          if (msg.type() !== 'error') return;
          const where = msg.location().url;
          problems.push(`console.error: ${msg.text()}${where ? ` (${where})` : ''}`);
        });
        page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
        page.on('response', (response) => {
          if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
        });
      };
      const watchContext = (c: BrowserContext) => {
        for (const page of c.pages()) watchPage(page);
        c.on('page', watchPage);
      };
      watchContext(context);
      const newContext = browser.newContext;
      browser.newContext = async (...args: Parameters<typeof newContext>) => {
        const c = await newContext.apply(browser, args);
        watchContext(c);
        return c;
      };
      try {
        await use((pattern) => void allowed.push(pattern));
      } finally {
        browser.newContext = newContext;
      }
      const unexpected = problems.filter((p) => !allowed.some((a) => a.test(p)));
      if (unexpected.length > 0 && testInfo.status === testInfo.expectedStatus) {
        throw new Error(`console errors, page errors or HTTP >= 400 during the test:\n${unexpected.join('\n')}`);
      }
    },
    { auto: true },
  ],
});
