(() => {
  const main = document.querySelector('#main-content');
  const template = document.querySelector('#project-template');
  const slug = new URLSearchParams(location.search).get('work');
  const sampleVideo = 'assets/sample-field-video.mp4';
  const samplePoster = 'assets/sample-field-video.webp';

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

  function link(label, href) {
    const anchor = element('a', label);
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

  function addCover(figure, project) {
    const imageUrl = webUrl(project.image?.src);
    if (!imageUrl) {
      const canvas = makeDiagram(project.illustration);
      figure.append(canvas, element('figcaption', 'Concept diagram'));
      return canvas;
    }

    const image = document.createElement('img');
    image.alt = project.image.alt || project.title;
    image.decoding = 'async';
    const caption = element('figcaption', project.image.caption);
    image.addEventListener('error', () => {
      const canvas = makeDiagram(project.illustration);
      image.replaceWith(canvas);
      caption.textContent = 'Concept diagram';
      caption.hidden = false;
      paintDiagram(canvas);
    }, { once: true });
    image.src = imageUrl.href;
    caption.hidden = !project.image.caption;
    figure.append(image, caption);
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

  function renderProject(project, nextProject, profile) {
    const view = template.content.cloneNode(true);
    const slot = (name) => view.querySelector(`[data-slot="${name}"]`);
    const content = {
      category: `Research / ${project.category}`,
      title: project.title,
      lede: project.lede || project.summary,
      overview: project.overview,
      validation: project.validation,
    };
    for (const [name, value] of Object.entries(content)) slot(name).textContent = value;

    const meta = [['Organization', project.organization], ['Timeline', project.period], ['Research area', project.category]];
    for (const [label, value] of meta) {
      if (!value) continue;
      const item = element('div');
      item.append(element('dt', label), element('dd', value));
      slot('meta').append(item);
    }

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
    if (section) section.scrollIntoView({ behavior: 'instant' });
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
      const response = await fetch('content/projects.json');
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
