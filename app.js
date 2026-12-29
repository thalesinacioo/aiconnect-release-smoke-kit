// Page wiring: render the catalog, handle the area filter, hand the local
// tool to the chat element, and load the AI Connect elements script.
(function () {
  'use strict';

  var catalogEl = document.getElementById('catalog');
  var countEl = document.getElementById('catalog-count');
  var emptyEl = document.getElementById('catalog-empty');
  var filtersEl = document.getElementById('area-filters');
  var chatEl = document.getElementById('release-chat');

  var AREA_LABELS = {
    all: 'All areas',
    smoke: 'Smoke',
    regression: 'Regression',
    mobile: 'Mobile',
    accessibility: 'Accessibility',
    failures: 'Failures',
    i18n: 'i18n'
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function renderCard(check) {
    var card = el('article', 'card');
    card.dataset.area = check.area;
    card.dataset.checkId = check.id;

    var top = el('div', 'card-top');
    top.appendChild(el('span', 'area-tag', AREA_LABELS[check.area] || check.area));
    top.appendChild(el('h3', null, check.title));
    card.appendChild(top);

    var risk = el('p');
    risk.appendChild(el('span', 'label', 'Risk: '));
    risk.appendChild(document.createTextNode(check.risk));
    card.appendChild(risk);

    var when = el('p');
    when.appendChild(el('span', 'label', 'When: '));
    when.appendChild(document.createTextNode(check.when));
    card.appendChild(when);

    var steps = el('ol');
    check.steps.forEach(function (step) {
      steps.appendChild(el('li', null, step));
    });
    card.appendChild(steps);

    var evidence = el('p');
    evidence.appendChild(el('span', 'label', 'Evidence: '));
    evidence.appendChild(document.createTextNode(check.evidence));
    card.appendChild(evidence);

    return card;
  }

  function render(area) {
    var checks =
      area === 'all'
        ? window.ReleaseChecks.all
        : window.ReleaseChecks.search({ area: area });

    catalogEl.replaceChildren.apply(
      catalogEl,
      checks.map(renderCard)
    );
    emptyEl.hidden = checks.length > 0;
    countEl.textContent =
      checks.length === 1 ? '1 check' : checks.length + ' checks';
  }

  ['all'].concat(window.ReleaseChecks.areas).forEach(function (area) {
    var button = el('button', 'filter-button', AREA_LABELS[area]);
    button.type = 'button';
    button.dataset.area = area;
    button.setAttribute('aria-pressed', area === 'all' ? 'true' : 'false');
    button.addEventListener('click', function () {
      filtersEl.querySelectorAll('.filter-button').forEach(function (other) {
        other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
      });
      render(area);
    });
    filtersEl.appendChild(button);
  });

  render('all');

  // The tools property can be set before the elements script loads; the
  // element takes the value over when it is defined.
  chatEl.tools = window.ReleaseChecks.tools;

  var script = document.createElement('script');
  script.src =
    'https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1/dist/aiconnect-elements.js';
  script.defer = true;
  if (window.SITE_KEY) {
    script.dataset.siteKey = window.SITE_KEY;
    chatEl.setAttribute('site-key', window.SITE_KEY);
  }
  document.body.appendChild(script);
})();
