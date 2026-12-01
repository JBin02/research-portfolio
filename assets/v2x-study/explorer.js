(() => {
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function readout(label) {
    const group = element('div');
    const value = element('dd');
    group.append(element('dt', label), value);
    return { group, value };
  }

  function mount(target, data) {
    const { trials, model } = data;
    const routes = Object.fromEntries(model.routes.map(route => [route.id, route]));
    const explorer = element('div', '', 'v2x-explorer');
    const phase = element('label', '', 'v2x-phase');
    const slider = element('input');
    slider.id = 'v2x-departure-offset';
    phase.htmlFor = slider.id;
    slider.type = 'range';
    slider.min = '0';
    slider.max = String(trials.length - 1);
    slider.step = '1';
    slider.value = String(Math.max(0, trials.findIndex(run => run.departureOffsetSeconds === 15)));
    const phaseValue = element('span', '', 'v2x-phase-value');
    phaseValue.setAttribute('aria-hidden', 'true');
    phase.append(element('span', 'Departure offset in the signal cycle'), phaseValue, slider);

    const map = element('div', '', 'v2x-route-map');
    map.innerHTML = `
      <svg viewBox="0 0 620 205" aria-hidden="true" focusable="false">
        <defs>
          <path id="v2x-direct-road" d="M52 103 190 52H430L568 103"/>
          <path id="v2x-alternate-road" d="M52 103 190 154H430L568 103"/>
        </defs>
        <use href="#v2x-direct-road" class="v2x-road"/>
        <use href="#v2x-alternate-road" class="v2x-road"/>
        <use href="#v2x-direct-road" class="v2x-selected" data-route="direct"/>
        <use href="#v2x-alternate-road" class="v2x-selected" data-route="alternate"/>
        <use href="#v2x-direct-road" class="v2x-reference"/>
        <circle class="v2x-junction" cx="190" cy="52" r="7"/>
        <circle class="v2x-junction" cx="430" cy="52" r="7"/>
        <circle class="v2x-junction" cx="190" cy="154" r="7"/>
        <circle class="v2x-junction" cx="430" cy="154" r="7"/>
        <circle class="v2x-endpoint" cx="52" cy="103" r="5"/>
        <circle class="v2x-endpoint" cx="568" cy="103" r="5"/>
        <text x="52" y="132">Start</text>
        <text x="568" y="132">Goal</text>
        <text x="310" y="30">Direct corridor</text>
        <text x="310" y="185">Alternate corridor</text>
      </svg>`;

    const baseline = readout('Distance baseline · dashed');
    const aware = readout('Signal-aware · solid');
    const readouts = element('dl', '', 'v2x-run-readouts');
    readouts.append(baseline.group, aware.group);
    const status = element('p', '', 'v2x-run-status');
    status.setAttribute('role', 'status');

    function renderRun() {
      const run = trials[Number(slider.value)];
      phaseValue.textContent = `${run.departureOffsetSeconds} s`;
      slider.setAttribute('aria-valuetext', `${run.departureOffsetSeconds} seconds into the signal cycle`);
      for (const path of map.querySelectorAll('[data-route]')) {
        path.classList.toggle('is-chosen', path.dataset.route === run.v2xRoute);
      }
      const direct = routes.direct;
      const chosen = routes[run.v2xRoute];
      baseline.value.textContent = `${direct.distanceMeters} m · ${run.baselineSeconds} s trip · ${run.baselineWaitSeconds} s wait`;
      aware.value.textContent = `${chosen.distanceMeters} m · ${run.v2xSeconds} s trip · ${run.v2xWaitSeconds} s wait`;
      const saved = run.baselineSeconds - run.v2xSeconds;
      status.textContent = run.v2xRoute === 'alternate'
        ? `The alternate corridor arrives ${saved} s sooner at this departure offset.`
        : 'Both planners take the direct corridor at this departure offset.';
    }

    explorer.append(phase, map, readouts, status);
    target.replaceChildren(explorer);
    slider.addEventListener('input', renderRun);
    renderRun();
  }

  window.V2xExplorer = { mount };
})();
