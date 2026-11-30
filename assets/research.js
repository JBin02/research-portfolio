(() => {
  const list = document.querySelector('#research-index-list');
  const status = document.querySelector('#research-status');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  async function readContent(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Failed to load ${path}`);
    return response.json();
  }

  function fillConcept(figure, project) {
    const canvas = element('canvas');
    canvas.dataset.illustration = project.illustration || 'sensor';
    canvas.width = 690;
    canvas.height = 350;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Concept diagram for ${project.title}`);
    canvas.textContent = `Concept diagram for ${project.title}`;
    figure.replaceChildren(canvas, element('figcaption', 'research-row-caption', 'Concept diagram'));
    window.drawPortfolioArt?.(canvas);
  }

  function projectMedia(project) {
    const figure = element('figure', 'research-row-media');
    if (!project.image?.src) {
      fillConcept(figure, project);
      return figure;
    }

    const image = element('img');
    image.alt = project.image.alt || project.title;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.addEventListener('error', () => fillConcept(figure, project), { once: true });
    image.src = project.image.src;
    figure.append(image);
    if (project.image.caption) {
      figure.append(element('figcaption', 'research-row-caption', project.image.caption));
    }
    return figure;
  }

  function makeProject(project) {
    const item = element('li');
    const link = element('a', 'research-row');
    const body = element('div', 'research-row-body');
    const title = element('h2', '', project.title);
    const encodedSlug = encodeURIComponent(project.slug);
    title.id = `research-${encodedSlug}`;
    link.href = `project.html?work=${encodedSlug}`;
    link.setAttribute('aria-labelledby', title.id);
    body.append(title);

    const terms = Array.isArray(project.keywords) ? project.keywords.filter(term => typeof term === 'string' && term.trim()) : [];
    if (terms.length) {
      const keywords = element('ul', 'research-keywords');
      keywords.setAttribute('aria-label', 'Research keywords');
      for (const term of terms) keywords.append(element('li', '', term));
      body.append(keywords);
    }

    const summary = project.summary || project.lede;
    if (summary) body.append(element('p', 'research-row-summary', summary));
    const credit = [project.organization, project.year].filter(Boolean).join(' · ');
    if (credit) body.append(element('p', 'research-row-meta', credit));
    if (project.note) body.append(element('p', 'research-row-note', project.note));

    link.append(projectMedia(project), body);
    item.append(link);
    return item;
  }

  function showStatus(message) {
    status.hidden = false;
    status.textContent = message;
  }

  async function showResearch() {
    showStatus('Loading research…');
    try {
      const data = await readContent('content/projects.json');
      if (!Array.isArray(data)) throw new Error('Invalid research catalog');
      const projects = data.filter(project => project?.slug && project.title);
      if (!projects.length) {
        showStatus('Research projects will appear here.');
        return;
      }

      list.replaceChildren(...projects.map(makeProject));
      list.hidden = false;
      status.hidden = true;
    } catch {
      showStatus('Research projects are temporarily unavailable. Refresh the page to try again.');
    }
  }

  async function showName() {
    try {
      const profile = await readContent('content/profile.json');
      if (typeof profile?.name !== 'string' || !profile.name.trim()) return;
      document.querySelector('#copyright-name').textContent = profile.name;
      document.querySelector('.brand').setAttribute('aria-label', `${profile.name}, home`);
      document.title = `Research | ${profile.name}`;
    } catch {
      // The page already includes the default portfolio name.
    }
  }

  showResearch();
  showName();
})();
