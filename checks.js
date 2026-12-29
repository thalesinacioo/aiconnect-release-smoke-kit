// Release checklist catalog and the local search tool the chat calls.
// Plain script, no build step: the page and the tests share this file.
(function () {
  'use strict';

  var AREAS = ['smoke', 'regression', 'mobile', 'accessibility', 'failures', 'i18n'];

  var CHECKS = [
    {
      id: 'smoke-critical-paths',
      area: 'smoke',
      title: 'Critical paths open and complete',
      risk: 'A broken entry point blocks every user on day one, before any deeper defect matters.',
      when: 'On the release candidate, before any wider test pass.',
      steps: [
        'Open the home screen signed out and signed in.',
        'Complete the main task of the product end to end.',
        'Repeat on the oldest supported browser or app version.'
      ],
      evidence: 'Pass or fail per path, with build number and environment recorded.'
    },
    {
      id: 'smoke-deploy-rollback',
      area: 'smoke',
      title: 'Deploy and rollback drill',
      risk: 'A release that cannot be rolled back turns a small defect into an outage.',
      when: 'Once per release train, and after any pipeline change.',
      steps: [
        'Deploy the candidate to staging with the production pipeline.',
        'Run the smoke pass, then roll back to the previous build.',
        'Confirm data written by the candidate still reads correctly.'
      ],
      evidence: 'Timings for deploy and rollback, plus the rollback decision owner.'
    },
    {
      id: 'smoke-config-flags',
      area: 'smoke',
      title: 'Config and feature flag audit',
      risk: 'A flag left in the wrong state ships unfinished work or hides a fixed feature.',
      when: 'Right before the release is cut.',
      steps: [
        'List every flag changed since the last release.',
        'Compare staging values with the intended production values.',
        'Confirm each new feature has an owner and a kill switch.'
      ],
      evidence: 'Flag list with intended state, signed off by the release owner.'
    },
    {
      id: 'regression-changed-areas',
      area: 'regression',
      title: 'Changed-area regression pass',
      risk: 'Most escaped defects sit next to the code that changed, not inside it.',
      when: 'After feature freeze, scoped by the diff since the last release.',
      steps: [
        'Map changed modules to the user flows that touch them.',
        'Run automated regression for those flows first.',
        'Explore the seams manually: shared state, caches, and permissions.'
      ],
      evidence: 'Coverage note naming flows tested and flows deliberately skipped.'
    },
    {
      id: 'regression-data-migration',
      area: 'regression',
      title: 'Data migration on production-shaped data',
      risk: 'Migrations pass on empty tables and fail on real volume, nulls, and old formats.',
      when: 'Whenever the release changes schema or stored formats.',
      steps: [
        'Restore an anonymized production snapshot to staging.',
        'Run the migration and time it against the maintenance window.',
        'Verify row counts, checksums, and a sample of old records.'
      ],
      evidence: 'Migration duration and verification queries with their results.'
    },
    {
      id: 'regression-api-contracts',
      area: 'regression',
      title: 'API contract compatibility',
      risk: 'A renamed field breaks mobile clients and partners that cannot update at once.',
      when: 'On every release that touches a public or mobile API.',
      steps: [
        'Diff response schemas against the previous release.',
        'Run contract tests for the two oldest supported client versions.',
        'Confirm deprecated fields still return until their removal date.'
      ],
      evidence: 'Schema diff attached to the release notes, breaking changes called out.'
    },
    {
      id: 'mobile-small-viewport',
      area: 'mobile',
      title: 'Small viewport layout pass',
      risk: 'Fixed bars and wide tables push actions off screen on narrow phones.',
      when: 'On the release candidate, at 375px and at the smallest supported width.',
      steps: [
        'Walk the critical paths at 375px wide.',
        'Check for horizontal scrolling and clipped buttons.',
        'Rotate to landscape and back mid-task.'
      ],
      evidence: 'Screenshots of each critical screen at the smallest width.'
    },
    {
      id: 'mobile-slow-network',
      area: 'mobile',
      title: 'Slow network and offline behavior',
      risk: 'Users on weak connections see spinners forever or lose work they typed.',
      when: 'Before any release with new network calls or larger payloads.',
      steps: [
        'Throttle to slow 4G and repeat the critical paths.',
        'Go offline mid-task, then reconnect.',
        'Confirm typed input and queued actions survive the gap.'
      ],
      evidence: 'Load timings under throttle and the offline recovery result.'
    },
    {
      id: 'a11y-keyboard-focus',
      area: 'accessibility',
      title: 'Keyboard-only completion and focus order',
      risk: 'A focus trap or lost focus makes the product unusable without a mouse.',
      when: 'On every release that adds or moves interactive elements.',
      steps: [
        'Complete the main task using only Tab, Shift+Tab, Enter, and Escape.',
        'Watch focus after dialogs open, close, and after async updates.',
        'Confirm the focus indicator is visible on every stop.'
      ],
      evidence: 'Keyboard path notes, with any focus loss filed as a defect.'
    },
    {
      id: 'a11y-contrast-labels',
      area: 'accessibility',
      title: 'Contrast, labels, and touch targets',
      risk: 'Low contrast text and unlabeled controls exclude users and fail audits.',
      when: 'With the visual pass, before sign-off.',
      steps: [
        'Run an automated accessibility scan on the main screens.',
        'Check text contrast and target size by hand where the scan is unsure.',
        'Confirm every input and icon button has an accessible name.'
      ],
      evidence: 'Scan report plus manual notes for items the scan cannot judge.'
    },
    {
      id: 'failures-readable-errors',
      area: 'failures',
      title: 'Failure messages a visitor can act on',
      risk: 'Raw error codes leave users stuck and flood support with screenshots.',
      when: 'Whenever a new failure state or error code ships.',
      steps: [
        'Force each failure: locked account, limit reached, provider down.',
        'Read the message as a first-time user and follow its instruction.',
        'Confirm no stack trace, code, or internal name reaches the screen.'
      ],
      evidence: 'Screenshot per failure state with the exact wording shown.'
    },
    {
      id: 'failures-retry-idempotency',
      area: 'failures',
      title: 'Retry safety and duplicate actions',
      risk: 'A double tap or automatic retry can charge twice or create duplicates.',
      when: 'Before releases that add payments, orders, or other write actions.',
      steps: [
        'Double-tap submit and refresh during the request.',
        'Kill the connection after sending, then retry.',
        'Confirm exactly one record exists and the UI says what happened.'
      ],
      evidence: 'Record count after retries and the message shown to the user.'
    },
    {
      id: 'i18n-string-expansion',
      area: 'i18n',
      title: 'Long-string and expansion layout',
      risk: 'Translations run longer than the source text and break buttons and cards.',
      when: 'When new screens or copy ship, in the longest supported language.',
      steps: [
        'Switch to the longest language and walk the critical paths.',
        'Look for truncated labels, overlapping text, and wrapped buttons.',
        'Check plural forms with counts of zero, one, and many.'
      ],
      evidence: 'Screenshots in the longest language for each main screen.'
    },
    {
      id: 'i18n-formats-rtl',
      area: 'i18n',
      title: 'Date, number, currency, and RTL formats',
      risk: 'Wrong formats mislead users about money and time, and RTL breaks layout order.',
      when: 'On releases touching billing, scheduling, or a new locale.',
      steps: [
        'Verify dates, decimals, and currency symbols per locale.',
        'Open an RTL locale and check reading order and icon direction.',
        'Confirm user-entered values round-trip without reformatting loss.'
      ],
      evidence: 'Format table per locale, checked against known examples.'
    }
  ];

  function normalize(text) {
    return String(text || '').toLowerCase();
  }

  var STOPWORDS = {
    a: 1, an: 1, and: 1, are: 1, before: 1, check: 1, checks: 1, for: 1,
    i: 1, in: 1, of: 1, on: 1, or: 1, release: 1, run: 1, should: 1,
    test: 1, tests: 1, the: 1, to: 1, what: 1, which: 1, with: 1
  };

  function queryWords(query) {
    return normalize(query)
      .split(/[^a-z0-9]+/)
      .filter(function (word) {
        return word.length > 2 && !STOPWORDS[word];
      })
      .map(function (word) {
        return word.replace(/s$/, '');
      });
  }

  // Models pass natural language, not keywords: "which checks should I run
  // before a mobile release" must still find the mobile checks. So the
  // query ranks by meaningful word matches instead of requiring every
  // word, and an explicit area never gets zeroed out by the query text.
  function search(args) {
    var area = normalize(args && args.area).trim();
    var words = queryWords(args && args.query);
    var pool = CHECKS.filter(function (check) {
      return !area || check.area === area;
    });

    if (!words.length) return pool;

    var scored = pool
      .map(function (check) {
        var title = normalize(check.title);
        var haystack = normalize(
          [check.id, check.area, check.title, check.risk, check.when].join(' ')
        );
        var score = 0;
        words.forEach(function (word) {
          if (check.area === word) score += 3;
          if (title.indexOf(word) !== -1) score += 2;
          else if (haystack.indexOf(word) !== -1) score += 1;
        });
        return { check: check, score: score };
      })
      .filter(function (entry) {
        return entry.score > 0;
      })
      .sort(function (a, b) {
        return b.score - a.score;
      })
      .map(function (entry) {
        return entry.check;
      });

    if (scored.length) return scored;
    return area ? pool : [];
  }

  var tools = {
    listTools: function () {
      return Promise.resolve([
        {
          name: 'search_release_checks',
          description:
            'Search the release checklist catalog. Returns matching checks with ' +
            'their area, title, risk, when to run them, steps, and evidence. ' +
            'Call this before recommending any check.',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Words to match against check titles, risks, and timing, for example "mobile" or "rollback".'
              },
              area: {
                type: 'string',
                enum: AREAS.slice(),
                description: 'Restrict results to one checklist area.'
              }
            },
            additionalProperties: false
          }
        }
      ]);
    },

    callTool: function (name, args) {
      if (name !== 'search_release_checks') {
        return Promise.reject(new Error('Unknown tool: ' + name));
      }
      var results = search(args || {});
      return Promise.resolve(
        JSON.stringify({ count: results.length, checks: results })
      );
    }
  };

  window.ReleaseChecks = {
    areas: AREAS.slice(),
    all: CHECKS.slice(),
    search: search,
    tools: tools
  };
})();
