function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function makeLink(label, url, className) {
  const link = element('a', className, label);
  link.setAttribute('href', url);
  return link;
}

async function readContent(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Unable to load ${path}`);
  return response.json();
}

function showProfile(profile) {
  const { links, photo } = profile;
  document.title = `${profile.name} — ${profile.headline}`;
  document.querySelectorAll('[data-name]').forEach(node => { node.textContent = profile.name; });
  document.querySelectorAll('[data-initials]').forEach(node => { node.textContent = profile.initials; });
  document.querySelector('#hero-role').textContent = profile.role;
  document.querySelector('#hero-focus').textContent = profile.headline;
  document.querySelector('#hero-bio').textContent = profile.introduction;
  document.querySelector('#hero-location').textContent = `${profile.university} · ${profile.location}`;
  const lab = document.querySelector('#hero-lab');
  lab.textContent = profile.laboratory;
  if (profile.laboratoryUrl) lab.href = profile.laboratoryUrl;
  else lab.removeAttribute('href');

  const profileLinks = document.querySelector('#profile-links');
  for (const [key, label] of [['cv', 'CV (PDF)'], ['github', 'GitHub'], ['scholar', 'Google Scholar'], ['linkedin', 'LinkedIn']]) {
    if (!links[key] && key !== 'linkedin') continue;
    const item = element('li');
    if (links[key]) item.append(makeLink(label, links[key]));
    else {
      const placeholder = element('span', 'profile-link-pending', label);
      placeholder.append(element('small', '', 'pending'));
      item.append(placeholder);
    }
    profileLinks.append(item);
  }
  const scholar = document.querySelector('#publications-link');
  if (links.scholar) scholar.href = links.scholar;
  else scholar.hidden = true;
  const contact = document.querySelector('#contact-link');
  if (links.email) {
    contact.href = `mailto:${links.email}`;
    contact.hidden = false;
  }

  if (photo?.src) {
    const image = new Image();
    image.src = photo.src;
    image.alt = photo.alt || '';
    image.width = 410;
    image.height = 460;
    image.loading = 'lazy';
    const thumbnail = image.cloneNode();
    thumbnail.loading = 'eager';
    thumbnail.alt = '';
    document.querySelector('#hero-portrait').replaceChildren(thumbnail);
    const figure = document.querySelector('#profile-photo');
    figure.append(image);
    if (photo.caption) figure.append(element('figcaption', '', photo.caption));
    figure.hidden = false;
  }

  document.querySelector('#profile-lead').textContent = profile.bio;
  for (const experience of profile.experience) {
    const item = element('li');
    const copy = element('div');
    copy.append(element('strong', '', experience.title), element('p', '', experience.description));
    item.append(element('span', '', experience.period), copy);
    document.querySelector('#experience').append(item);
  }
  for (const skill of profile.skills) {
    const item = element('div');
    item.append(element('dt', '', skill.title), element('dd', '', skill.items.join(' · ')));
    document.querySelector('#skills').append(item);
  }
  for (const award of profile.awards) {
    const item = element('li', '', award.event);
    item.append(element('span', '', award.award));
    document.querySelector('#awards').append(item);
  }
  for (const paper of profile.publications) {
    const row = element('li');
    const copy = element('div');
    copy.append(makeLink(paper.title, paper.url), element('p', '', paper.authors));
    row.append(element('span', 'publication-venue', paper.venue), copy);
    document.querySelector('#publication-list').append(row);
  }
}

function projectUrl(project) {
  return `project.html?work=${encodeURIComponent(project.slug)}`;
}

function createProjectCard(project) {
  const card = element('article', 'project-card');
  const link = makeLink('', projectUrl(project));
  const figure = element('figure', `project-image project-image-${project.illustration}`);
  if (project.image) {
    const image = new Image();
    image.src = project.image.src;
    image.alt = project.image.alt || '';
    image.loading = 'lazy';
    image.width = 900;
    image.height = 600;
    figure.append(image);
    if (project.image.caption) figure.append(element('figcaption', '', project.image.caption));
  } else {
    const illustration = element('canvas');
    illustration.dataset.illustration = project.illustration;
    illustration.setAttribute('aria-hidden', 'true');
    figure.append(illustration, element('figcaption', '', 'Concept illustration'));
    window.drawPortfolioArt(illustration);
  }
  const copy = element('div', 'project-copy');
  const meta = element('p', 'project-meta', project.organization || project.category);
  meta.append(element('span', '', project.year));
  copy.append(meta, element('h3', '', project.cardTitle), element('p', '', project.summary));
  link.append(figure, copy);
  card.append(link);
  return card;
}

function showProjects(projects) {
  const [first, second, third, ...more] = projects;
  const grid = document.querySelector('#featured-projects');
  for (const project of [first, second, third].filter(Boolean)) grid.append(createProjectCard(project));
  const list = document.querySelector('#additional-projects');
  for (const project of more) {
    const row = element('li');
    const link = makeLink('', projectUrl(project));
    link.append(element('span', 'archive-title', project.cardTitle), element('span', 'archive-category', project.category), element('span', 'archive-year', project.year));
    row.append(link);
    list.append(row);
  }
  document.querySelector('#project-archive').hidden = more.length === 0;
  const status = document.querySelector('#project-status');
  status.hidden = projects.length > 0;
  status.textContent = 'No projects are listed yet.';
}

readContent('content/profile.json').then(showProfile).catch(() => {
  document.querySelector('#profile-lead').textContent = 'The full profile could not be loaded.';
});
readContent('content/projects.json').then(showProjects).catch(() => {
  document.querySelector('#project-status').textContent = 'The project catalog could not be loaded. Refresh to try again.';
});
