import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

export type WalletMode = 'answer' | 'hold' | 'failure';

const DIST_DIR = join(
  __dirname,
  '..',
  '..',
  'node_modules',
  '@tensorpass',
  'aiconnect-elements',
  'dist',
);

/**
 * Serve the published elements bundle from the installed package instead of
 * the CDN. The element under test is the real release build; only the
 * delivery is local, which keeps the suite deterministic and offline-safe.
 */
export async function serveElements(page: Page): Promise<void> {
  for (const file of ['aiconnect-elements.js', 'aiconnect-mcp.js']) {
    const body = readFileSync(join(DIST_DIR, file));
    await page.route(`**/dist/${file}`, (route) =>
      route.fulfill({ contentType: 'text/javascript; charset=utf-8', body }),
    );
  }
  // With a site key set, the module checks free-answer status against the
  // TensorPass backend on load. Stub that backend so the suite stays
  // deterministic and offline-safe; the wallet flows under test do not
  // depend on the response body.
  for (const pattern of ['**://tensorpass.app/**', '**://*.tensorpass.app/**']) {
    await page.route(pattern, (route) =>
      route.fulfill({ contentType: 'application/json', body: '{}' }),
    );
  }
}

/**
 * Stand-in wallet that speaks the documented window.aiwallet protocol:
 * request(method, params, onEvent, signal) with status/connect/chat,
 * start and text stream events, and a ChatResponse result.
 *
 * Modes:
 * - answer: first chat step asks for the search_release_checks tool,
 *   second step answers from the tool result the page sends back.
 * - hold: streams a partial answer and stays open until aborted.
 * - failure: chat rejects with a wallet_locked failure code.
 */
export async function installWallet(page: Page, mode: WalletMode): Promise<void> {
  await serveElements(page);
  await page.addInitScript((walletMode: string) => {
    const link = { connected: true, providerName: 'Test AI', model: 'test-model' };

    const wallet = {
      isAIWallet: true,
      name: 'AI Wallet',
      host: 'extension',
      onLink: () => () => undefined,
      request: async (
        method: string,
        params?: {
          messages?: Array<{ role: string; content: unknown }>;
          tools?: Array<{ name: string }>;
        },
        onEvent?: (event: unknown) => void,
        signal?: AbortSignal,
      ) => {
        if (method === 'status' || method === 'connect') return link;
        if (method === 'disconnect') return { connected: false };
        if (method !== 'chat') return {};

        if (walletMode === 'failure') {
          const error = new Error(
            'RAW_WALLET_DEBUG_TEXT wallet vault is locked for this origin',
          ) as Error & { code?: string; status?: number };
          error.name = 'WalletRequestError';
          error.code = 'wallet_locked';
          error.status = 403;
          throw error;
        }

        onEvent?.({ kind: 'start', providerName: link.providerName, model: link.model });

        if (walletMode === 'hold') {
          onEvent?.({ kind: 'text', delta: 'Working through the mobile checks' });
          await new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(signal.reason), {
              once: true,
            });
          });
          return {
            message: { role: 'assistant', content: 'Working through the mobile checks' },
            finishReason: 'stop',
            model: link.model,
          };
        }

        const messages = params?.messages ?? [];
        const toolMessage = messages.find((message) => message.role === 'tool');

        if (!toolMessage) {
          // First step: ask the page to run its local catalog search.
          return {
            message: {
              role: 'assistant',
              content: '',
              toolCalls: [
                {
                  id: 'call_1',
                  name: 'search_release_checks',
                  arguments: { area: 'mobile' },
                },
              ],
            },
            finishReason: 'toolCalls',
            model: link.model,
          };
        }

        // Second step: answer from the tool result, naming real checks.
        let titles: string[] = [];
        try {
          const raw =
            typeof toolMessage.content === 'string'
              ? toolMessage.content
              : JSON.stringify(toolMessage.content);
          // The SDK wraps tool results in <tool-result-...> tags before
          // handing them to the model, so extract the JSON object inside.
          const json = raw.match(/\{[\s\S]*\}/)?.[0] ?? raw;
          const parsed = JSON.parse(json) as {
            checks?: Array<{ title: string; risk: string }>;
          };
          titles = (parsed.checks ?? []).map(
            (check) => `${check.title} (risk: ${check.risk})`,
          );
        } catch {
          titles = [];
        }

        const answer =
          titles.length > 0
            ? `For a mobile release, run these checks first: ${titles.join('; ')}.`
            : 'The catalog returned no mobile checks.';

        onEvent?.({ kind: 'text', delta: answer });
        return {
          message: { role: 'assistant', content: answer },
          finishReason: 'stop',
          model: link.model,
        };
      },
    };

    Object.assign(window, { aiwallet: wallet });
  }, mode);
}
