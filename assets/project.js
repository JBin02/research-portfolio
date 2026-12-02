(() => {
  const main = document.querySelector('#main-content');
  const template = document.querySelector('#project-template');
  // A study whose address has changed still opens from its earlier address, which is then corrected in the address bar.
  const moved = { 'launch-slip-control': 'caddy-traction-control' };
  const address = new URL(location.href);
  const requested = address.searchParams.get('work');
  const slug = moved[requested] || requested;
  if (slug !== requested) {
    address.searchParams.set('work', slug);
    history.replaceState(history.state, '', address);
  }
  const sampleVideo = 'assets/sample-field-video.mp4';
  const samplePoster = 'assets/sample-field-video.webp';
  const assetVersion = '10';

  const illustrationLabels = {
    cart: 'Illustration of an autonomous ground robot and its navigation path',
    caddy: 'Illustration of LiDAR-based pedestrian tracking',
    route: 'Illustration of a planned route through an urban street network',
    sensor: 'Illustration of a robot mapping its surroundings with range sensors',
    control: 'Illustration of a feedback control system for a mobile platform',
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function webUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value, document.baseURI);
      return ['https:', 'http:'].includes(url.protocol) ? url : null;
    } catch {
      return null;
    }
  }

  function link(label, href, className) {
    const anchor = element('a', label, className);
    anchor.href = href;
    return anchor;
  }

  function projectHref(project) {
    return `project.html?work=${encodeURIComponent(project.slug)}`;
  }

  function makeDiagram(type) {
    const canvas = document.createElement('canvas');
    const label = illustrationLabels[type] || illustrationLabels.sensor;
    canvas.dataset.illustration = type || 'sensor';
    canvas.width = 960;
    canvas.height = 540;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    canvas.textContent = label;
    return canvas;
  }

  function paintDiagram(canvas) {
    if (window.drawPortfolioArt) window.drawPortfolioArt(canvas);
  }

  // A cover can be a YouTube video. Only its still picture loads with the page; the player comes from YouTube when
  // the reader presses play, and takes the place of the picture.
  function addVideoCover(figure, cover) {
    const id = cover.youtube;
    const stills = ['maxresdefault', 'hqdefault'].map(name => `https://i.ytimg.com/vi/${id}/${name}.jpg`);
    figure.classList.add('is-video');
    const frame = element('div', '', 'cover-video');
    const play = element('button', '', 'cover-video-play');
    play.type = 'button';
    play.setAttribute('aria-label', `Play the video: ${cover.title}`);
    const still = document.createElement('img');
    still.alt = '';
    still.decoding = 'async';
    // If no still can be loaded, the play button stands on the plain dark frame.
    const nextStill = () => {
      if (stills.length) still.src = stills.shift();
      else still.remove();
    };
    // YouTube answers a missing large still with a 120 px placeholder instead of an error.
    still.addEventListener('load', () => {
      if (still.naturalWidth <= 120) nextStill();
    });
    still.addEventListener('error', nextStill);
    nextStill();
    const label = element('span', '', 'cover-video-label');
    label.append(element('strong', cover.title), element('span', cover.meta));
    play.append(still, element('span', '', 'cover-video-mark'), label);
    play.addEventListener('click', () => {
      const player = document.createElement('iframe');
      player.title = cover.title;
      player.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      play.replaceWith(player);
      player.focus();
    }, { once: true });
    frame.append(play);
    figure.append(frame, fillRichText(element('figcaption'), cover.caption));
    return null;
  }

  function addCover(figure, project) {
    if (/^[\w-]{11}$/.test(project.cover?.youtube || '')) return addVideoCover(figure, project.cover);
    const cover = project.cover?.src ? project.cover : project.image;
    const imageUrl = webUrl(cover?.src);
    if (!imageUrl) {
      const canvas = makeDiagram(project.illustration);
      figure.append(canvas, element('figcaption', 'Concept diagram'));
      return canvas;
    }

    const image = document.createElement('img');
    image.alt = cover.alt || project.title;
    image.decoding = 'async';
    const caption = element('figcaption', cover.caption);
    let frame = image;
    // A wide cover can name a narrower picture for small screens, and is shown whole instead of cropped.
    if (project.cover && cover === project.cover) {
      figure.classList.add('is-whole');
      if (cover.size) [image.width, image.height] = cover.size;
      const narrowUrl = webUrl(cover.narrowSrc);
      if (narrowUrl) {
        frame = document.createElement('picture');
        const source = document.createElement('source');
        source.media = '(max-width: 680px)';
        source.srcset = narrowUrl.href;
        if (cover.narrowSize) {
          source.setAttribute('width', cover.narrowSize[0]);
          source.setAttribute('height', cover.narrowSize[1]);
        }
        frame.append(source, image);
      }
    }
    image.addEventListener('error', () => {
      const canvas = makeDiagram(project.illustration);
      frame.replaceWith(canvas);
      figure.classList.remove('is-whole');
      caption.textContent = 'Concept diagram';
      caption.hidden = false;
      paintDiagram(canvas);
    }, { once: true });
    image.src = imageUrl.href;
    caption.hidden = !cover.caption;
    figure.append(frame, caption);
    return null;
  }

  function makeResultsTable(results) {
    const wrapper = element('div', '', 'results-scroll');
    const table = element('table', '', 'results-table');
    table.createCaption().textContent = results.caption;
    const columns = table.createTHead().insertRow();
    for (const label of results.headers) {
      const header = element('th', label);
      header.scope = 'col';
      columns.append(header);
    }
    const body = table.createTBody();
    for (const [label, ...values] of results.rows) {
      const row = body.insertRow();
      const header = element('th', label);
      header.scope = 'row';
      row.append(header);
      for (const value of values) row.append(element('td', String(value)));
    }
    wrapper.append(table);
    return wrapper;
  }

  function showPublications(target, publications) {
    if (!publications.length) {
      target.append(element('p', 'Publication links pending.'));
      return;
    }
    const list = element('ul', '', 'publication-list');
    for (const publication of publications) {
      const item = element('li');
      const url = webUrl(publication.url);
      const title = url ? link(publication.title, url.href) : element('strong', publication.title);
      item.append(title, element('p', publication.meta));
      list.append(item);
    }
    target.append(list);
  }

  function makeVideo(url, title) {
    const player = element('video', '', 'detail-video');
    player.setAttribute('aria-label', title);
    player.controls = true;
    player.preload = 'none';
    player.playsInline = true;
    player.src = url;
    player.append(link('Open the video', url));
    return player;
  }

  function showVideo(target, video) {
    const url = webUrl(video?.url);
    const title = video?.title || 'Experiment video';
    if (url) {
      if (/\.(mp4|webm|ogg|ogv)$/i.test(url.pathname)) target.append(makeVideo(url.href, title));
      else target.append(link(title, url.href));
      return;
    }

    const sample = element('div', '', 'media-placeholder');
    const player = makeVideo(sampleVideo, 'Sample rover animation');
    player.poster = samplePoster;
    const description = video?.title ? `${title} pending. Sample rover animation below.` : 'Sample rover animation. Project footage pending.';
    sample.append(element('p', description), player);
    target.append(sample);
  }

  // ---- Story pages: a project with `sections` is laid out from blocks of text, figures, video and widgets ----

  // Text may contain [label](address) links and x_t style subscripts.
  function fillRichText(node, text) {
    const pattern = /\[([^\]]+)\]\(([^\s)]+)\)|_(\{[^}]+\}|[A-Za-z0-9])/g;
    const source = text ?? '';
    let cursor = 0;
    for (const match of source.matchAll(pattern)) {
      node.append(source.slice(cursor, match.index));
      if (match[3]) {
        node.append(element('sub', match[3].replace(/[{}]/g, '')));
      } else {
        const url = webUrl(match[2]);
        node.append(url ? link(match[1], url.href, 'inline-link') : match[1]);
      }
      cursor = match.index + match[0].length;
    }
    node.append(source.slice(cursor));
    return node;
  }

  function makeImage(picture) {
    const image = document.createElement('img');
    image.alt = picture.alt || '';
    image.loading = 'lazy';
    image.decoding = 'async';
    if (picture.size) [image.width, image.height] = picture.size;
    image.src = picture.src;
    return image;
  }

  function makeCaption(title, text) {
    const caption = element('figcaption');
    if (title) caption.append(element('strong', title));
    if (text) caption.append(fillRichText(element('span'), text));
    return caption;
  }

  const loadedScripts = new Map();
  function loadScript(path) {
    if (!loadedScripts.has(path)) {
      loadedScripts.set(path, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${path}?v=${assetVersion}`;
        script.addEventListener('load', resolve, { once: true });
        script.addEventListener('error', () => reject(new Error(`Could not load ${path}`)), { once: true });
        document.head.append(script);
      }));
    }
    return loadedScripts.get(path);
  }

  async function readJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return response.json();
  }

  const blocks = {
    text(block) {
      const group = element('div', '', 'story-text');
      for (const paragraph of block.paragraphs) group.append(fillRichText(element('p'), paragraph));
      return group;
    },

    figure(block) {
      const figure = element('figure', '', `story-figure is-${block.frame || 'plain'}`);
      if (block.measure) figure.classList.add(`is-${block.measure}`);
      const image = makeImage(block);
      if (block.frame === 'diagram') {
        // Diagrams keep a readable size on small screens and scroll sideways instead of shrinking.
        const scroll = element('div', '', 'story-scroll');
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'group');
        scroll.setAttribute('aria-label', block.alt || 'Diagram');
        scroll.append(image);
        figure.append(scroll, element('p', 'Swipe sideways to see the whole diagram.', 'story-swipe'));
      } else {
        figure.append(image);
      }
      if (block.caption) figure.append(makeCaption('', block.caption));
      return figure;
    },

    gallery(block) {
      const wrapper = element('div', '', 'story-gallery-block');
      if (block.measure) wrapper.classList.add(`is-${block.measure}`);
      const grid = element('div', '', `story-gallery is-${block.frame || 'plain'}`);
      grid.style.setProperty('--columns', block.columns || block.items.length);
      grid.style.setProperty('--columns-small', block.columnsSmall || Math.min(2, block.items.length));
      for (const item of block.items) {
        const figure = element('figure');
        figure.append(makeImage(item));
        if (item.title || item.text) figure.append(makeCaption(item.title, item.text));
        grid.append(figure);
      }
      wrapper.append(grid);
      if (block.caption) wrapper.append(fillRichText(element('p', '', 'story-note'), block.caption));
      return wrapper;
    },

    facts(block) {
      const list = element('dl', '', 'story-facts');
      for (const fact of block.items) {
        const item = element('div');
        item.append(element('dt', fact.label), element('dd', fact.value));
        list.append(item);
      }
      return list;
    },

    table(block) {
      return makeResultsTable(block);
    },

    // A numbered photo beside the list of parts the numbers point at.
    parts(block) {
      const wrapper = element('div', '', 'story-parts');
      const figure = element('figure', '', 'story-figure is-plain');
      figure.append(makeImage(block.image));
      if (block.image.caption) figure.append(makeCaption('', block.image.caption));
      const list = element('ol', '', 'story-part-list');
      for (const part of block.items) {
        const item = element('li');
        const copy = element('div');
        copy.append(element('p', part.kind, 'story-part-kind'), element('strong', part.name));
        const details = element('ul');
        for (const detail of part.details) details.append(element('li', detail));
        copy.append(details);
        item.append(element('span', part.mark, 'story-mark'), copy);
        list.append(item);
      }
      wrapper.append(figure, list);
      return wrapper;
    },

    steps(block) {
      const list = element('ol', '', 'story-steps');
      for (const step of block.items) {
        const item = element('li');
        item.append(element('strong', step.title), fillRichText(element('p'), step.text));
        list.append(item);
      }
      return list;
    },

    formulas(block) {
      const list = element('dl', '', 'story-formulas');
      for (const formula of block.items) {
        const item = element('div');
        item.append(element('dt', formula.label), fillRichText(element('dd'), formula.formula));
        list.append(item);
      }
      return list;
    },

    columns(block) {
      const wrapper = element('div', '', 'story-columns');
      for (const column of block.columns) {
        const section = element('section');
        section.append(element('h3', column.title));
        const list = element('ol');
        for (const entry of column.items) {
          const item = element('li');
          item.append(element('strong', entry.title), fillRichText(element('p'), entry.text));
          list.append(item);
        }
        section.append(list);
        wrapper.append(section);
      }
      return wrapper;
    },

    videos(block) {
      const grid = element('div', '', 'story-videos');
      if (block.layout === 'pair') grid.classList.add('is-pair');
      if (block.measure) grid.classList.add(`is-${block.measure}`);
      for (const clip of block.items) {
        const figure = element('figure', '', `story-video is-${clip.shape || 'portrait'}`);
        const player = document.createElement('video');
        player.controls = true;
        player.muted = true;
        player.loop = true;
        player.playsInline = true;
        player.preload = 'none';
        player.poster = clip.poster;
        player.setAttribute('controlslist', 'nodownload noplaybackrate');
        player.setAttribute('disablepictureinpicture', '');
        player.setAttribute('aria-label', `${clip.title}. ${clip.text}`);
        if (clip.size) [player.width, player.height] = clip.size;
        player.src = clip.src;
        figure.append(player, makeCaption(clip.title, clip.text));
        grid.append(figure);
      }
      return grid;
    },

    chart(block) {
      const wrapper = element('figure', '', 'story-figure is-chart');
      const target = element('div');
      target.append(element('p', 'Loading the chart…', 'story-note'));
      wrapper.append(target);
      if (block.caption) wrapper.append(makeCaption('', block.caption));
      Promise.all([loadScript('assets/timeseries.js'), readJson(block.data)]).then(([, data]) => {
        window.TimeSeries.mount(target, {
          label: block.label,
          time: data.time,
          xLabel: block.xLabel,
          xTicks: block.xTicks,
          tableStep: block.tableStep,
          panels: block.panels.map(panel => ({ ...panel, values: data[panel.key] })),
        });
      }).catch(() => {
        target.replaceChildren(element('p', 'The chart could not be loaded. Refresh the page to try again.', 'story-note'));
      });
      return wrapper;
    },

    simulation(block) {
      const wrapper = element('figure', '', 'story-figure is-simulation');
      const target = element('div');
      target.append(element('p', 'Loading the simulation…', 'story-note'));
      wrapper.append(target);
      if (block.caption) wrapper.append(makeCaption('', block.caption));
      // A block names its scripts (loaded in order) and the global whose mount() draws it; the default is the L-car run.
      const scripts = block.scripts || ['assets/lcar-sim.js'];
      const ready = scripts.reduce((chain, path) => chain.then(() => loadScript(path)), Promise.resolve());
      const dataPath = block.data || block.route;
      Promise.all([ready, dataPath ? readJson(dataPath) : null]).then(([, data]) => {
        window[block.api || 'LcarSimulation'].mount(target, block.data ? data : data?.points);
      }).catch(() => {
        target.replaceChildren(element('p', 'The simulation could not be loaded. Refresh the page to try again.', 'story-note'));
      });
      return wrapper;
    },

    // Talk and paper cards: picture, title, people, venue, and pill links.
    talks(block) {
      const list = element('ul', '', 'talk-cards');
      for (const talk of block.items) {
        const item = element('li');
        if (talk.image) {
          const figure = element('figure');
          figure.append(makeImage(talk.image));
          item.append(figure);
        } else {
          item.classList.add('is-plain');
        }
        const copy = element('div');
        copy.append(element('h3', talk.title));
        if (talk.people) copy.append(element('p', talk.people, 'talk-people'));
        if (talk.venue) copy.append(element('p', talk.venue, 'talk-venue'));
        const pills = (talk.links || []).map(entry => [entry.label, webUrl(entry.url)]).filter(([, url]) => url);
        if (pills.length) {
          const row = element('div', '', 'pill-row');
          for (const [label, url] of pills) row.append(link(label, url.href, 'pill'));
          copy.append(row);
        }
        item.append(copy);
        list.append(item);
      }
      return list;
    },
  };

  // Title block in the style of a paper's project page: full title, people, affiliations, venue, quick links.
  function showHeading(intro, heading) {
    const meta = intro.querySelector('[data-slot="meta"]');
    const block = element('div', '', 'detail-byline');
    if (heading.subtitle) block.append(element('p', heading.subtitle, 'detail-subtitle'));
    if (heading.people?.length) {
      const people = element('p', '', 'detail-people');
      heading.people.forEach((person, index) => {
        if (index) people.append(', ');
        people.append(element('span', person.name));
        if (person.role) people.append(` (${person.role})`);
        if (person.mark) people.append(element('sup', person.mark));
      });
      block.append(people);
    }
    for (const affiliation of heading.affiliations || []) {
      const line = element('p', '', 'detail-affiliation');
      if (affiliation.mark) line.append(element('sup', affiliation.mark));
      line.append(affiliation.name);
      block.append(line);
    }
    if (heading.venue) block.append(element('p', heading.venue, 'detail-venue'));
    const actions = (heading.actions || []).map(action => [action.label, action.href]);
    if (actions.length) {
      const row = element('div', '', 'pill-row');
      for (const [label, href] of actions) row.append(link(label, href, 'pill'));
      block.append(row);
    }
    meta.before(block);
  }

  function showStory(view, project) {
    const contents = view.querySelector('.detail-contents');
    const content = view.querySelector('.detail-content');
    contents.replaceChildren(element('p', 'On this page', 'eyebrow'));
    content.replaceChildren();
    for (const part of project.sections) {
      const section = element('section', '', 'detail-section story-section');
      section.id = part.id;
      section.append(element('h2', part.title));
      for (const block of part.blocks) {
        const make = blocks[block.type];
        if (make) section.append(make(block));
      }
      content.append(section);
      contents.append(link(part.short || part.title, `#${part.id}`));
    }
    view.querySelector('.detail-body').classList.add('is-story');
  }

  function renderProject(project, nextProject, profile) {
    const view = template.content.cloneNode(true);
    const slot = (name) => view.querySelector(`[data-slot="${name}"]`);
    const story = Array.isArray(project.sections) && project.sections.length > 0;
    const content = {
      category: `Research / ${project.category}`,
      title: project.title,
      lede: project.lede || project.summary,
    };
    if (!story) Object.assign(content, { overview: project.overview, validation: project.validation });
    for (const [name, value] of Object.entries(content)) slot(name).textContent = value;

    const meta = [[project.organizationLabel || 'Organization', project.organization], ['Timeline', project.period], ['Research area', project.category]];
    for (const [label, value] of meta) {
      if (!value) continue;
      const item = element('div');
      item.append(element('dt', label), element('dd', value));
      slot('meta').append(item);
    }
    if (project.heading) showHeading(view.querySelector('.detail-intro'), project.heading);

    if (story) {
      showStory(view, project);
    } else {
      for (const step of project.approach || []) {
        const item = element('li');
        item.append(element('strong', step.title), document.createTextNode(` ${step.text}`));
        slot('approach').append(item);
      }

      const validation = view.querySelector('#validation');
      if (project.results) validation.append(makeResultsTable(project.results));
      const source = webUrl(project.sourceUrl);
      if (source) {
        const reference = element('p');
        reference.append(link('Original project notes', source.href));
        validation.append(reference);
      }
      showPublications(slot('publications'), project.publications || []);
      showVideo(slot('video'), project.video);
    }
    const canvas = addCover(slot('cover'), project);
    main.replaceChildren(view);
    if (canvas) paintDiagram(canvas);

    const brand = document.querySelector('#brand-name');
    if (profile?.name) {
      brand.textContent = profile.name;
      brand.parentElement.setAttribute('aria-label', `${profile.name}, home`);
      document.querySelector('#copyright-name').textContent = profile.name;
    }
    document.title = `${project.title} | ${brand.textContent}`;
    document.querySelector('meta[name="description"]').content = project.summary;
    const nextLink = document.querySelector('#next-project');
    if (nextProject && nextProject !== project) {
      nextLink.href = projectHref(nextProject);
      nextLink.textContent = `Next study · ${nextProject.cardTitle || nextProject.title}`;
      nextLink.hidden = false;
    }

    const section = document.getElementById(location.hash.slice(1));
    if (section) landOn(section);
  }

  // A page opened with a #section in its address starts at that section, without the glide that in-page links have.
  // Charts and simulations further up are mounted a moment later and push the section down, so until the page has
  // settled, or the reader moves, the section is put back under the header.
  function landOn(section) {
    const arrive = () => section.scrollIntoView({ behavior: 'instant' });
    arrive();
    if (!('ResizeObserver' in window)) return;
    const settling = new ResizeObserver(arrive);
    const gestures = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const stop = () => {
      settling.disconnect();
      for (const gesture of gestures) removeEventListener(gesture, stop);
    };
    settling.observe(main);
    for (const gesture of gestures) addEventListener(gesture, stop, { passive: true });
    setTimeout(stop, 5000);
  }

  function showError(title, message) {
    const panel = element('div', '', 'detail-intro');
    const description = element('p', message, 'lede');
    description.setAttribute('role', 'status');
    panel.append(element('h1', title, 'detail-title'), description);
    panel.append(link('Browse all research', 'research.html'));
    main.replaceChildren(panel);
  }

  async function loadProject() {
    if (!slug) {
      showError('Choose a study', 'Browse the research collection to open a case study.');
      return;
    }
    try {
      const profileRequest = fetch('content/profile.json')
        .then((response) => response.ok ? response.json() : null)
        .catch(() => null);
      const response = await fetch(`content/projects.json?v=${assetVersion}`);
      if (!response.ok) throw new Error('Project list unavailable');
      const projects = await response.json();
      const index = projects.findIndex((project) => project.slug === slug);
      if (index < 0) {
        showError('Study not found', 'The study may have moved. Browse the research collection to find another case study.');
        return;
      }
      renderProject(projects[index], projects[(index + 1) % projects.length], await profileRequest);
    } catch {
      showError('Study unavailable', 'Refresh the page or return to the research collection.');
    }
  }

  loadProject();
})();
