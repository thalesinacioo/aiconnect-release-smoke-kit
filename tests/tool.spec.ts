import { expect, test } from '@playwright/test';
import { installWallet } from './helpers/wallet';

type ToolResult = {
  definition: unknown;
  mobile: { count: number; areas: string[]; titles: string[] };
  byQuery: number;
  naturalQuery: { count: number; areas: string[] };
  areaWithQuery: number;
  unknownError: string;
  elementHasTools: boolean;
};

test.describe('search_release_checks tool contract', () => {
  test('listTools schema, filtered callTool, unknown tool error', async ({ page }) => {
    await installWallet(page, 'answer');
    await page.goto('/');

    const result = await page.evaluate(async (): Promise<ToolResult> => {
      const releaseChecks = (
        window as unknown as {
          ReleaseChecks: {
            tools: {
              listTools: () => Promise<unknown[]>;
              callTool: (name: string, args: unknown) => Promise<string>;
            };
          };
        }
      ).ReleaseChecks;

      const [definition] = await releaseChecks.tools.listTools();

      const mobile = JSON.parse(
        await releaseChecks.tools.callTool('search_release_checks', {
          area: 'mobile',
        }),
      ) as { count: number; checks: Array<{ area: string; title: string }> };

      const byQuery = JSON.parse(
        await releaseChecks.tools.callTool('search_release_checks', {
          query: 'rollback',
        }),
      ) as { count: number };

      // Regression: a real model passed the whole question as the query
      // and got zero results back. Natural language must still match.
      const naturalQuery = JSON.parse(
        await releaseChecks.tools.callTool('search_release_checks', {
          query: 'which checks should I run before a mobile release',
        }),
      ) as { count: number; checks: Array<{ area: string }> };

      const areaWithQuery = JSON.parse(
        await releaseChecks.tools.callTool('search_release_checks', {
          area: 'mobile',
          query: 'mobile release checks',
        }),
      ) as { count: number };

      let unknownError = '';
      try {
        await releaseChecks.tools.callTool('delete_everything', {});
      } catch (error) {
        unknownError = error instanceof Error ? error.message : String(error);
      }

      const chat = document.querySelector('aiconnect-chat') as unknown as {
        tools?: unknown;
      };

      return {
        definition,
        mobile: {
          count: mobile.count,
          areas: mobile.checks.map((check) => check.area),
          titles: mobile.checks.map((check) => check.title),
        },
        byQuery: byQuery.count,
        naturalQuery: {
          count: naturalQuery.count,
          areas: naturalQuery.checks.map((check) => check.area),
        },
        areaWithQuery: areaWithQuery.count,
        unknownError,
        elementHasTools: Boolean(chat.tools),
      };
    });

    expect(result.definition).toMatchObject({
      name: 'search_release_checks',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          area: {
            type: 'string',
            enum: ['smoke', 'regression', 'mobile', 'accessibility', 'failures', 'i18n'],
          },
        },
      },
    });
    expect(result.mobile.count).toBe(2);
    expect(result.mobile.areas).toEqual(['mobile', 'mobile']);
    expect(result.mobile.titles).toContain('Small viewport layout pass');
    expect(result.byQuery).toBe(1);
    expect(result.naturalQuery.count).toBeGreaterThan(0);
    expect(result.naturalQuery.areas[0]).toBe('mobile');
    expect(result.areaWithQuery).toBe(2);
    expect(result.unknownError).toMatch(/Unknown tool: delete_everything/);
    expect(result.elementHasTools).toBe(true);
  });
});
