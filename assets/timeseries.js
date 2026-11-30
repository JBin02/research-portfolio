// Stacked line charts that share one time axis, with a crosshair read-out and a data table.
// Used on project pages for field measurements: TimeSeries.mount(container, { time, xLabel, xTicks, panels, tableStep }).
(function (root) {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const MARGIN = { left: 40, right: 14, top: 10, bottom: 8, axis: 24 };

  function svg(tag, attributes, text) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes || {})) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function html(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function format(value, panel) {
    return value === null || value === undefined ? 'no reading' : `${value.toFixed(panel.digits ?? 2)} ${panel.unit}`;
  }

  function mount(container, config) {
    const { time, panels } = config;
    const xMin = config.xTicks[0], xMax = config.xTicks[config.xTicks.length - 1];
    const plots = html('div', 'chart-plots');
    const tooltip = html('div', 'chart-tooltip');
    tooltip.hidden = true;
    const tooltipTime = html('p', 'chart-tooltip-time');
    tooltip.append(tooltipTime);
    const tooltipRows = panels.map(panel => {
      const row = html('p', 'chart-tooltip-row');
      const value = html('strong');
      row.append(html('span', 'chart-key'), value, html('span', '', panel.short || panel.title));
      tooltip.append(row);
      return value;
    });
    plots.tabIndex = 0;
    plots.setAttribute('role', 'group');
    plots.setAttribute('aria-label', `${config.label}. Use the left and right arrow keys to read values.`);

    let frames = [];
    let index = -1;

    function draw() {
      const width = Math.max(260, Math.round(plots.getBoundingClientRect().width));
      const plotHeight = width < 520 ? 124 : 150;
      const innerWidth = width - MARGIN.left - MARGIN.right;
      const x = value => MARGIN.left + (value - xMin) / (xMax - xMin) * innerWidth;
      frames = [];
      const nodes = [];

      panels.forEach((panel, order) => {
        const lastPanel = order === panels.length - 1;
        const height = MARGIN.top + plotHeight + (lastPanel ? MARGIN.axis + 14 : MARGIN.bottom);
        const yMax = panel.ticks[panel.ticks.length - 1];
        const y = value => MARGIN.top + plotHeight - value / yMax * plotHeight;
        const figure = html('figure', 'chart-panel');
        const heading = html('figcaption', '', `${panel.title} (${panel.unit})`);
        if (panel.reference) {
          const key = html('span', 'chart-reference-key', panel.reference.label);
          key.prepend(html('span', 'chart-reference-swatch'));
          heading.append(key);
        }
        figure.append(heading);
        const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, width, height, 'aria-hidden': 'true' });

        for (const tick of panel.ticks) {
          chart.append(svg('line', { class: tick === 0 ? 'chart-axis' : 'chart-grid', x1: MARGIN.left, x2: width - MARGIN.right, y1: y(tick) + 0.5, y2: y(tick) + 0.5 }));
          chart.append(svg('text', { class: 'chart-tick', x: MARGIN.left - 7, y: y(tick) + 4, 'text-anchor': 'end' }, String(tick)));
        }
        if (lastPanel) {
          for (const tick of config.xTicks) {
            chart.append(svg('text', { class: 'chart-tick', x: x(tick), y: MARGIN.top + plotHeight + 17, 'text-anchor': 'middle' }, String(tick)));
          }
          chart.append(svg('text', { class: 'chart-tick', x: MARGIN.left + innerWidth / 2, y: height - 3, 'text-anchor': 'middle' }, config.xLabel));
        }
        if (panel.reference) {
          const level = y(panel.reference.value);
          chart.append(svg('line', { class: 'chart-reference', x1: MARGIN.left, x2: width - MARGIN.right, y1: level, y2: level }));
        }

        // Missing readings break the line instead of being bridged.
        let path = '', pen = false;
        panel.values.forEach((value, i) => {
          if (value === null) {
            pen = false;
            return;
          }
          path += `${pen ? 'L' : 'M'}${x(time[i]).toFixed(1)} ${y(value).toFixed(1)}`;
          pen = true;
        });
        chart.append(svg('path', { class: 'chart-line', d: path }));

        const cursor = svg('line', { class: 'chart-cursor', y1: MARGIN.top, y2: MARGIN.top + plotHeight, visibility: 'hidden' });
        const marker = svg('circle', { class: 'chart-marker', r: 4.5, visibility: 'hidden' });
        chart.append(cursor, marker);
        figure.append(chart);
        nodes.push(figure);
        frames.push({ cursor, marker, y });
      });

      plots.replaceChildren(...nodes, tooltip);
      plots.dataset.width = width;
      frames.x = x;
      show(index);
    }

    function show(next) {
      index = next;
      const active = index >= 0;
      tooltip.hidden = !active;
      for (const [order, frame] of frames.entries()) {
        const value = active ? panels[order].values[index] : null;
        frame.cursor.setAttribute('visibility', active ? 'visible' : 'hidden');
        frame.marker.setAttribute('visibility', active && value !== null ? 'visible' : 'hidden');
        if (!active) continue;
        const px = frames.x(time[index]);
        frame.cursor.setAttribute('x1', px);
        frame.cursor.setAttribute('x2', px);
        if (value !== null) {
          frame.marker.setAttribute('cx', px);
          frame.marker.setAttribute('cy', frame.y(value));
        }
        tooltipRows[order].textContent = format(value, panels[order]);
      }
      if (!active) return;
      tooltipTime.textContent = `${time[index].toFixed(1)} s`;
      const width = Number(plots.dataset.width);
      const px = frames.x(time[index]);
      const side = px > width * 0.62;
      tooltip.style.left = side ? '' : `${px + 12}px`;
      tooltip.style.right = side ? `${width - px + 12}px` : '';
    }

    function nearest(clientX) {
      const box = plots.getBoundingClientRect();
      const innerWidth = box.width - MARGIN.left - MARGIN.right;
      const value = xMin + (clientX - box.left - MARGIN.left) / innerWidth * (xMax - xMin);
      let best = 0;
      for (let i = 1; i < time.length; i++) {
        if (Math.abs(time[i] - value) < Math.abs(time[best] - value)) best = i;
      }
      return best;
    }

    plots.addEventListener('pointermove', event => show(nearest(event.clientX)));
    plots.addEventListener('pointerdown', event => show(nearest(event.clientX)));
    plots.addEventListener('pointerleave', () => {
      if (document.activeElement !== plots) show(-1);
    });
    plots.addEventListener('focus', () => {
      if (index < 0) show(Math.floor(time.length / 2));
    });
    plots.addEventListener('blur', () => show(-1));
    plots.addEventListener('keydown', event => {
      const jump = event.shiftKey ? 10 : 1;
      const moves = { ArrowLeft: index - jump, ArrowRight: index + jump, Home: 0, End: time.length - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      show(Math.min(time.length - 1, Math.max(0, moves[event.key])));
    });

    // The same numbers as a table, for readers who do not use the pointer or the chart.
    const details = html('details', 'chart-table');
    details.append(html('summary', '', 'Data table'));
    const table = html('table');
    const head = table.createTHead().insertRow();
    for (const name of [config.xLabel, ...panels.map(panel => `${panel.title} (${panel.unit})`)]) {
      const cell = html('th', '', name);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    for (let i = 0; i < time.length; i += config.tableStep || 10) {
      const row = body.insertRow();
      row.append(html('td', '', time[i].toFixed(0)));
      for (const panel of panels) row.append(html('td', '', panel.values[i] === null ? '–' : panel.values[i].toFixed(panel.digits ?? 2)));
    }
    const scroll = html('div', 'chart-table-scroll');
    scroll.append(table);
    details.append(scroll);

    container.classList.add('chart');
    container.replaceChildren(plots, details);
    draw();
    if ('ResizeObserver' in root) {
      let queued = 0;
      new ResizeObserver(() => {
        if (queued || Number(plots.dataset.width) === Math.max(260, Math.round(plots.getBoundingClientRect().width))) return;
        queued = root.requestAnimationFrame(() => {
          queued = 0;
          draw();
        });
      }).observe(plots);
    }
  }

  root.TimeSeries = { mount };
})(window);
