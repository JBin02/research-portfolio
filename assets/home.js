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
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Unable to load ${path}`);
  return response.json();
}

function fillTimeline(id, entries) {
  const timeline = document.getElementById(id);
  for (const entry of entries) {
    const item = element('li');
    const copy = element('div');
    const title = entry.url ? makeLink(entry.title, entry.url) : element('strong', '', entry.title);
    copy.append(title, element('p', '', entry.description));
    item.append(element('span', '', entry.period), copy);
    timeline.append(item);
  }
}

function showProfile(profile) {
  const { links, photo } = profile;
  document.title = `${profile.name} — Autonomous Mobility & Robotics`;
  document.querySelectorAll('[data-name]').forEach(node => { node.textContent = profile.name; });
  document.querySelector('.home .brand').setAttribute('aria-label', `${profile.name}, home`);
  document.querySelector('#hero-focus').textContent = profile.headline;
  const lab = document.querySelector('#profile-lab');
  lab.textContent = profile.laboratory;
  if (profile.laboratoryUrl) lab.href = profile.laboratoryUrl;
  else lab.hidden = true;

  const emailUrl = links.email ? `mailto:${links.email}` : '';
  document.querySelectorAll('[data-profile-link]').forEach(link => {
    const key = link.dataset.profileLink;
    const url = key === 'email' ? emailUrl : links[key];
    link.parentElement.hidden = !url;
    if (url) link.href = url;
  });
  const scholar = document.querySelector('#publications-link');
  if (links.scholar) scholar.href = links.scholar;
  else scholar.hidden = true;
  const contact = document.querySelector('#contact-link');
  contact.hidden = !emailUrl;
  if (emailUrl) {
    contact.href = emailUrl;
    contact.textContent = links.email;
  }

  if (photo?.src) {
    const image = new Image();
    image.src = photo.src;
    image.alt = photo.alt || '';
    image.width = 354;
    image.height = 354;
    image.loading = 'lazy';
    image.decoding = 'async';
    const figure = document.querySelector('#profile-photo');
    figure.append(image);
    if (photo.caption) figure.append(element('figcaption', '', photo.caption));
    figure.hidden = false;
  }

  document.querySelector('#profile-lead').textContent = profile.introduction;
  document.querySelector('#profile-bio').textContent = profile.bio;
  fillTimeline('education', profile.education);
  fillTimeline('experience', profile.experience);
  fillTimeline('talk-list', profile.talks);
  for (const skill of profile.skills) {
    const item = element('div');
    const tags = element('ul', 'skill-tags');
    for (const name of skill.items) tags.append(element('li', '', name));
    const description = element('dd');
    description.append(tags);
    item.append(element('dt', '', skill.title), description);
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
  document.querySelector('#profile-bio').textContent = 'The full profile could not be loaded. Refresh to try again.';
});
readContent('content/projects.json').then(showProjects).catch(() => {
  document.querySelector('#project-status').textContent = 'The research catalog could not be loaded. Refresh to try again.';
});

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('reveal-pending');
      reveal.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -3% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(block => {
    if (!block.hidden && block.getBoundingClientRect().top < window.innerHeight) return;
    block.classList.add('reveal-pending');
    reveal.observe(block);
  });
}
