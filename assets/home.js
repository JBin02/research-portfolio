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

// Profile text may contain [label](https://address) to make part of a sentence a link.
function fillLinkedText(node, text) {
  const source = text ?? '';
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts = [];
  let cursor = 0;
  for (const match of source.matchAll(pattern)) {
    parts.push(source.slice(cursor, match.index), makeLink(match[1], match[2], 'inline-link'));
    cursor = match.index + match[0].length;
  }
  parts.push(source.slice(cursor));
  node.replaceChildren(...parts);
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
    if (entry.links?.length) {
      const pills = element('div', 'pill-row');
      for (const link of entry.links) pills.append(makeLink(link.label, link.url, 'pill'));
      copy.append(pills);
    }
    item.append(element('span', '', entry.period), copy);
    // An entry with a picture shows it at the side; it opens the same page as the title.
    if (entry.image?.src) {
      const thumb = element(entry.url ? 'a' : 'span', 'timeline-thumb');
      if (entry.url) {
        thumb.setAttribute('href', entry.url);
        thumb.tabIndex = -1;
        thumb.setAttribute('aria-hidden', 'true');
      }
      const picture = new Image(320, 192);
      picture.alt = entry.url ? '' : entry.image.alt || '';
      picture.loading = 'lazy';
      picture.decoding = 'async';
      picture.src = entry.image.src;
      thumb.append(picture);
      copy.classList.add('has-thumb');
      copy.append(thumb);
    }
    timeline.append(item);
  }
}

function makePortrait(src, alt) {
  const image = new Image(354, 354);
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = src;
  return image;
}

function showPortrait(photo, name) {
  if (!photo?.src) return;
  const figure = document.querySelector('#profile-photo');
  const primary = makePortrait(photo.src, photo.alt || name);
  if (photo.alternateSrc) {
    const stack = element('div', 'portrait-stack');
    const alternate = makePortrait(photo.alternateSrc, '');
    alternate.className = 'portrait-alternate';
    stack.append(primary, alternate);
    figure.append(stack);
  } else {
    figure.append(primary);
  }
  if (photo.caption) figure.append(element('figcaption', '', photo.caption));
  figure.hidden = false;
}

function showNews(news) {
  if (!news?.items?.length) return;
  document.querySelector('#news-title').textContent = news.title || 'News';
  const list = document.querySelector('#news');
  for (const entry of news.items) {
    const item = element('li');
    const copy = element('p');
    fillLinkedText(copy, entry.text);
    item.append(element('span', '', entry.period), copy);
    list.append(item);
  }
  document.querySelector('#news-block').hidden = false;
}

function showProfile(profile) {
  const { links, photo } = profile;
  document.title = profile.name;
  document.querySelectorAll('[data-name]').forEach(node => { node.textContent = profile.name; });
  document.querySelector('.home .brand').setAttribute('aria-label', `${profile.name}, home`);
  if (profile.focusAreas?.length) {
    document.querySelector('#hero-focus').replaceChildren(...profile.focusAreas.map(area => element('li', '', area)));
  }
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

  showPortrait(photo, profile.name);
  fillLinkedText(document.querySelector('#profile-lead'), profile.introduction);
  fillLinkedText(document.querySelector('#profile-bio'), profile.bio);
  showNews(profile.news);
  fillTimeline('education', profile.education);
  fillTimeline('experience', profile.experience);
  fillTimeline('talk-list', profile.talks);
  renderSkills(document.querySelector('#skills'), profile.skills);
  for (const award of profile.awards) {
    // An award with a url opens the research page of the work that received it.
    const item = element('li');
    item.append(award.url ? makeLink(award.event, award.url) : award.event, element('span', '', award.award));
    document.querySelector('#awards').append(item);
  }
  for (const paper of profile.publications) {
    const row = element('li');
    const copy = element('div');
    copy.append(makeLink(paper.title, paper.url));
    if (paper.originalTitle) {
      const original = element('p', '', paper.originalTitle);
      original.lang = 'ko';
      copy.append(original);
    }
    copy.append(element('p', '', paper.authors));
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
  const grid = document.querySelector('#featured-projects');
  projects.slice(0, 3).forEach(project => grid.append(createProjectCard(project)));
  const status = document.querySelector('#project-status');
  status.hidden = projects.length > 0;
  status.textContent = 'No projects are listed yet.';
}

const aboutProfileLinks = document.querySelector('.hero-inner .profile-links').cloneNode(true);
aboutProfileLinks.classList.add('about-profile-links');
document.querySelector('.about-overview').append(aboutProfileLinks);

const portfolioContentReady = Promise.all([
  readContent('content/profile.json?v=10').then(showProfile).catch(() => {
    document.querySelector('#profile-bio').textContent = 'The full profile could not be loaded. Refresh to try again.';
  }),
  readContent('content/projects.json').then(showProjects).catch(() => {
    document.querySelector('#project-status').textContent = 'The research catalog could not be loaded. Refresh to try again.';
  }),
]);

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
