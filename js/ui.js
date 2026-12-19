import { yearFilters, state } from './state.js';
import { toProposal, plainColour } from './data.js';
import { escapeHtml, formatText, getDisplayName } from './utils.js';

const BASE_TITLE = document.title;

let proposalsContainer;
let loadingEl;
let errorEl;
let sortSelect;
let proposalCountEl;
let searchInput;
let yearFiltersContainer;
let isInitialLoad = true;
let cardElements = new Map();

// Detect base path so /repo-name/year/slug works on GitHub Pages
const BASE_PATH = window.location.pathname.replace(/\/\d{4}\/[^/]+\/?$/, '').replace(/\/+$/, '');

function getProposalFromPath() {
  const path = window.location.pathname;
  const match = path.match(/\/(\d{4})\/([^/]+)\/?$/);
  if (match) return { year: match[1], slug: match[2] };
  // Support slug-only paths (e.g. from old email links missing the year)
  const slugOnly = path.replace(BASE_PATH, '').replace(/^\/+|\/+$/g, '');
  if (slugOnly && !slugOnly.includes('/')) return { year: null, slug: slugOnly };
  return null;
}

function proposalUrl(proposal) {
  const year = proposal.year || 'unknown';
  return `${BASE_PATH}/${year}/${proposal.slug}`;
}

function baseUrl() {
  return BASE_PATH || '/';
}

export function initUI(list) {
  proposalsContainer = document.getElementById('proposals-list');
  loadingEl = document.getElementById('loading');
  errorEl = document.getElementById('error');
  sortSelect = document.getElementById('sort-select');
  proposalCountEl = document.getElementById('proposal-count');
  searchInput = document.getElementById('search-input');
  yearFiltersContainer = document.getElementById('year-filters-container');

  attachEventListeners();
  loadData(list);
}

function attachEventListeners() {
  sortSelect.addEventListener('change', (event) => {
    state.sortMode = event.target.value;
    applyFiltersAndRender();
  });

  if (searchInput) {
    let searchDebounce;
    searchInput.addEventListener('input', (event) => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.searchQuery = event.target.value.trim().toLowerCase();
        applyFiltersAndRender();
      }, 150);
    });
  }

  window.addEventListener('popstate', () => {
    const info = getProposalFromPath();
    if (info) {
      if (state.currentProjectPage) {
        state.currentProjectPage.remove();
        state.currentProjectPage = null;
      }
      let proposal;
      if (info.year) {
        proposal = state.proposalData.find(
          (item) => item.slug === info.slug && (item.year || 'unknown') === info.year
        );
      } else {
        proposal = state.proposalData.find((item) => item.slug === info.slug);
        if (proposal) history.replaceState(null, '', proposalUrl(proposal) + window.location.hash);
      }
      if (proposal) openProposalPage(proposal, { skipPushState: true });
    } else {
      if (state.currentProjectPage) {
        // Use closeProjectPage but prevent it from pushing state again
        const page = state.currentProjectPage;
        page.remove();
        document.querySelector('.layout').style.display = '';
        const heroHeader = document.querySelector('.hero-header');
        if (heroHeader) heroHeader.style.display = '';
        document.body.classList.remove('project-view');
        state.currentProjectPage = null;
        document.title = BASE_TITLE;
      }
    }
  });
}

function buildYearFilters() {
  if (!yearFiltersContainer || !state.proposalData.length) return;
  
  // Clear existing year filters
  Object.keys(yearFilters).forEach(key => delete yearFilters[key]);
  
  // Get unique years from proposals
  const years = new Set();
  state.proposalData.forEach((proposal) => {
    if (proposal.year && proposal.year.trim()) {
      years.add(proposal.year.trim());
    }
  });
  
  // Sort years descending
  const sortedYears = Array.from(years).sort((a, b) => {
    const numA = parseInt(a) || 0;
    const numB = parseInt(b) || 0;
    return numB - numA;
  });
  
  // Clear existing buttons
  yearFiltersContainer.innerHTML = '';

  // Hide year filters if only one year exists
  if (sortedYears.length <= 1) {
    sortedYears.forEach(year => { yearFilters[year] = true; });
    return;
  }

  // Initialize only the most recent year as active, all others as inactive
  sortedYears.forEach((year, index) => {
    yearFilters[year] = index === 0; // Only first (most recent) year is true
  });
  
  // Create buttons
  sortedYears.forEach((year, index) => {
    const isActive = index === 0; // Only most recent year is active
    const button = document.createElement('button');
    button.type = 'button';
    button.className = isActive ? 'year-chip is-active' : 'year-chip';
    button.dataset.year = year;
    button.setAttribute('aria-pressed', String(isActive));
    button.textContent = year;
    button.addEventListener('click', () => {
      yearFilters[year] = !yearFilters[year];
      button.classList.toggle('is-active', yearFilters[year]);
      button.setAttribute('aria-pressed', String(yearFilters[year]));
      applyFiltersAndRender();
    });
    yearFiltersContainer.appendChild(button);
  });
}

async function loadData(list) {
  try {
    showLoading(true);
    const { open, artworks } = await list;
    // While a year takes proposals, the text at the top leads to it.
    if (open) {
      document.getElementById('submit-link').href = open.url;
      document.getElementById('submit').hidden = false;
    }
    state.proposalData = artworks.map(toProposal);
    if (!state.proposalData.length) {
      showError('No proposals yet.');
      showLoading(false);
      revealPage();
      return;
    }
    buildYearFilters();
    updateProposalCount(state.proposalData.length, state.proposalData.length);
    applyFiltersAndRender();
    showLoading(false);

    revealPage();

    // Stagger entrance of elements
    const staggerEls = [
      document.querySelector('.hero-header'),
      document.querySelector('.sidebar'),
      ...document.querySelectorAll('.proposal-card'),
    ].filter(Boolean);
    staggerEls.forEach((el, i) => {
      el.classList.add('stagger-in');
      el.style.animationDelay = `${i * 0.04}s`;
    });

    const initialInfo = getProposalFromPath();
    if (initialInfo) {
      let initialProposal;
      if (initialInfo.year) {
        initialProposal = state.proposalData.find(
          (item) => item.slug === initialInfo.slug && (item.year || 'unknown') === initialInfo.year
        );
      } else {
        // Slug-only URL (e.g. from old email links) — find by slug and fix the URL
        initialProposal = state.proposalData.find((item) => item.slug === initialInfo.slug);
        if (initialProposal) {
          history.replaceState(null, '', proposalUrl(initialProposal) + window.location.hash);
        }
      }
      if (initialProposal) {
        openProposalPage(initialProposal);
      }
    }
  } catch (error) {
    console.error(error);
    showError(error.message);
    updateProposalCount(0);
    showLoading(false);
    revealPage();
  }
}

function revealPage() {
  const preloader = document.getElementById('preloader');
  if (preloader) {
    preloader.classList.add('fade-out');
    setTimeout(() => preloader.remove(), 300);
  }
  document.body.classList.remove('is-loading');
}

function applyFiltersAndRender() {
  if (!state.proposalData.length) return;
  const filtered = state.proposalData.filter((proposal) => {
    // Year filter
    const year = (proposal.year || '').trim();
    const activeYears = Object.keys(yearFilters).filter(y => yearFilters[y] === true);
    const totalYears = Object.keys(yearFilters).length;
    const allYearsActive = activeYears.length === totalYears && totalYears > 0;
    
    let yearMatch;
    if (totalYears === 0) {
      // No year filters exist yet, show everything (initial state)
      yearMatch = true;
    } else if (allYearsActive) {
      // All years are active, show everything
      yearMatch = true;
    } else if (activeYears.length === 0) {
      // No years are selected, hide everything
      yearMatch = false;
    } else if (!year) {
      // No year specified, hide it
      yearMatch = false;
    } else {
      // Check if this specific year is active
      yearMatch = yearFilters.hasOwnProperty(year) && yearFilters[year] === true;
    }
    
    // Search filter
    let searchMatch = true;
    if (state.searchQuery) {
      const query = state.searchQuery;
      const searchableText = [
        proposal.title || '',
        proposal.name || '',
        proposal.category || '',
        proposal.description || '',
        proposal.summary || '',
        proposal.tags || '',
        ...proposal.answers.map((answer) => answer.text),
      ]
        .join(' ')
        .toLowerCase();
      searchMatch = searchableText.includes(query);
    }
    
    return yearMatch && searchMatch;
  });

  state.filteredList = sortProposals(filtered);
  updateProposalCount(state.filteredList.length, state.proposalData.length);
  renderProposals();
}

function sortProposals(list) {
  const copy = [...list];
  if (state.sortMode === 'title-asc') {
    return copy.sort((a, b) => a.titleLower.localeCompare(b.titleLower));
  }
  if (state.sortMode === 'title-desc') {
    return copy.sort((a, b) => b.titleLower.localeCompare(a.titleLower));
  }
  if (state.sortMode === 'year-asc') {
    return copy.sort((a, b) => {
      const yearA = parseInt(a.year) || 0;
      const yearB = parseInt(b.year) || 0;
      if (yearA !== yearB) return yearA - yearB;
      return a.titleLower.localeCompare(b.titleLower);
    });
  }
  if (state.sortMode === 'year-desc') {
    return copy.sort((a, b) => {
      const yearA = parseInt(a.year) || 0;
      const yearB = parseInt(b.year) || 0;
      if (yearA !== yearB) return yearB - yearA;
      return a.titleLower.localeCompare(b.titleLower);
    });
  }
  if (state.sortMode === 'category') {
    return copy.sort((a, b) => {
      const categoryA = (a.category || '').toLowerCase();
      const categoryB = (b.category || '').toLowerCase();
      if (categoryA !== categoryB) return categoryA.localeCompare(categoryB);
      return a.titleLower.localeCompare(b.titleLower);
    });
  }
  if (state.sortMode === 'newest') {
    return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  if (state.sortMode === 'oldest') {
    return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  // Default: sort by timestamp descending (newest first)
  return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function renderProposals() {
  const list = state.filteredList;

  // Ensure cards exist in the DOM
  const needsRebuild = cardElements.size === 0;
  const hasCardsInDom = proposalsContainer.querySelector('.proposal-card');

  if (needsRebuild) {
    proposalsContainer.innerHTML = '';
    state.proposalData.forEach((proposal) => {
      const card = createProposalCard(proposal);
      card.classList.add('card-clickable');
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'link');
      card.setAttribute('aria-label', proposal.title);
      card.dataset.slug = proposal.slug;
      card.dataset.uniqueKey = proposal.uniqueKey;
      card.addEventListener('click', () => openProposalPage(proposal));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProposalPage(proposal);
        }
      });
      proposalsContainer.appendChild(card);
      cardElements.set(proposal.uniqueKey, card);
    });
    
    if (isInitialLoad) {
      proposalsContainer.classList.add('cards-loaded');
      showLoading(false);
      isInitialLoad = false;
    }
  } else if (!hasCardsInDom) {
    // Re-attach existing cards in data order
    proposalsContainer.innerHTML = '';
    state.proposalData.forEach((proposal) => {
      const card = cardElements.get(proposal.uniqueKey);
      if (card) {
        proposalsContainer.appendChild(card);
      }
    });
  }

  // Reorder and toggle visibility based on filtered/sorted list
  const visibleUniqueKeys = new Set(list.map(p => p.uniqueKey));
  let visibleCount = 0;

  // Reorder DOM to match sorted list
  list.forEach((proposal) => {
    const card = cardElements.get(proposal.uniqueKey);
    if (card) {
      proposalsContainer.appendChild(card);
      card.style.display = '';
      visibleCount++;
    }
  });

  // Hide cards not in filtered list
  cardElements.forEach((card, uniqueKey) => {
    if (!visibleUniqueKeys.has(uniqueKey)) {
      card.style.display = 'none';
    }
  });

  proposalsContainer.classList.toggle('single', visibleCount === 1);

  if (visibleCount === 0) {
    if (!proposalsContainer.querySelector('.empty')) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'empty';
      emptyDiv.textContent = 'No proposals match the selected filters.';
      proposalsContainer.appendChild(emptyDiv);
    }
  } else {
    const emptyDiv = proposalsContainer.querySelector('.empty');
    if (emptyDiv) {
      emptyDiv.remove();
    }
  }
  
  // Hide loading when cards are ready
  if (proposalsContainer.classList.contains('cards-loaded')) {
    showLoading(false);
  }
}

// The answers in the order this page has always had; a question it does not know comes last.
const ORDER = [
  'Experience & Interaction', 'Scale & Footprint', 'Materials', 'Engineering & Structure', 'Build, Transport & Strike',
  'Placement Preferences', 'Technology', 'Power', 'Sound',
];
const place = (name) => (ORDER.indexOf(name) + ORDER.length + 1) % (ORDER.length + 1);

function buildDetailSections(proposal) {
  const answers = [...proposal.answers].sort((a, b) => place(a.name) - place(b.name));
  const sections = [
    { label: 'Summary', value: formatText(proposal.summary) },
    { label: 'Tags', value: formatText(proposal.tags) },
    ...answers.map(({ name, text }) => ({ label: name, value: formatText(text), dividerAfter: name === ORDER[0] })),
    {
      label: 'Files',
      value: proposal.files
        .map((file) => `<a class="inline-link" href="${escapeHtml(file.url)}" target="_blank" rel="noopener">${escapeHtml(file.name)}</a>`)
        .join('<br>'),
    },
  ].filter((section) => section.value);

  return sections
    .map(
      (section, i) => `
        <div class="detail-section">
          <h3>${escapeHtml(section.label)}</h3>
          <p>${section.value}</p>
        </div>
        ${section.dividerAfter && i < sections.length - 1 ? '<hr>' : ''}
      `
    )
    .join('');
}

function createProposalCard(
  proposal,
  { showAllDetails = false, showHeader = true } = {}
) {
  const card = document.createElement('article');
  card.className = 'proposal-card';
  if (showAllDetails) {
    card.classList.add('modal-view');
  }

  const detailSections = buildDetailSections(proposal);
  const detailsHTML = showAllDetails && detailSections ? `
        <div class="details-content">
            ${detailSections}
        </div>
    ` : '';

  card.dataset.slug = proposal.slug;

  const authorMarkup = !showAllDetails && showHeader ? formatAuthor(proposal) : '';
  const categoryHTML = proposal.category ? `<span class="category-badge">${escapeHtml(proposal.category)}</span>` : '';
  const headerHTML = showHeader
    ? `
        <header>
            <div class="title-row">
                <h2>${escapeHtml(proposal.title)}</h2>
                <div class="title-row-right">
                    ${categoryHTML}
                </div>
            </div>
            ${authorMarkup}
        </header>
    `
    : '';

  const plain = `<div class="cover-image plain" style="background:${plainColour(proposal.title)}"></div>`;
  const picture = (url, className, alt) =>
    `<a href="${escapeHtml(url)}" target="_blank" rel="noopener"><img class="${className}" src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"></a>`;

  if (showAllDetails) {
    const detailImageHTML = proposal.images.length > 1
      ? `<div class="detail-gallery">${proposal.images.map((url, i) => picture(url, 'gallery-image', `${proposal.title} ${i + 1}`)).join('')}</div>`
      : `<div class="detail-image">${proposal.images.length ? picture(proposal.images[0], 'cover-image', proposal.title) : plain}</div>`;

    card.innerHTML = `
        <div class="detail-layout">
            ${detailImageHTML}
            <div class="detail-text">
                ${headerHTML}
                <div class="card-body">
                    <div class="detail-section">
                        <h3>Concept</h3>
                        <div class="summary">${formatText(proposal.description || 'No description provided.')}</div>
                    </div>
                    ${detailsHTML}
                </div>
                            </div>
        </div>
    `;
  } else {
    card.innerHTML = `
        <div class="card-content">
            ${headerHTML}
            <div class="card-body">
                <div class="summary">${formatText(proposal.description || 'No description provided.')}</div>
            </div>
                    </div>
        <div class="card-thumb">${proposal.thumb ? `<img class="cover-image" src="${escapeHtml(proposal.thumb)}" alt="" loading="lazy" decoding="async">` : plain}</div>
    `;
  }

  return card;
}

function formatAuthor(proposal) {
  const displayName = getDisplayName(proposal);
  if (!displayName) return '';
  const year = proposal.year ? `, ${proposal.year}` : '';
  return `<div class="author">${escapeHtml(displayName + year)}</div>`;
}

function openProposalPage(proposal, { skipPushState = false } = {}) {
  // Hide listing UI and hero, switch to neutral bg
  const layout = document.querySelector('.layout');
  layout.style.display = 'none';
  const heroHeader = document.querySelector('.hero-header');
  if (heroHeader) heroHeader.style.display = 'none';
  document.body.classList.add('project-view');

  // Build project page
  const page = document.createElement('div');
  page.className = 'project-page';

  const header = document.createElement('header');
  header.className = 'project-header';

  const backLink = document.createElement('a');
  backLink.className = 'back-link';
  backLink.href = baseUrl();
  backLink.textContent = '← Art Grants';
  backLink.addEventListener('click', (e) => {
    e.preventDefault();
    closeProjectPage(page);
  });

  const titleEl = document.createElement('h1');
  titleEl.className = 'project-title';
  titleEl.textContent = proposal.title || 'Untitled Proposal';

  const meta = document.createElement('div');
  meta.className = 'project-meta';
  const displayName = getDisplayName(proposal);
  const parts = [];
  if (displayName) parts.push(escapeHtml(displayName));
  if (proposal.year) parts.push(escapeHtml(proposal.year));
  if (proposal.category) parts.push(`<span class="category-badge">${escapeHtml(proposal.category)}</span>`);
  meta.innerHTML = parts.join(' · ');

  // Next project link
  const currentIndex = state.filteredList.findIndex(p => p.uniqueKey === proposal.uniqueKey);
  const nextProposal = currentIndex !== -1 ? state.filteredList[(currentIndex + 1) % state.filteredList.length] : null;

  const headerTop = document.createElement('div');
  headerTop.className = 'project-header-top';
  headerTop.appendChild(backLink);
  if (nextProposal && nextProposal.uniqueKey !== proposal.uniqueKey) {
    const nextLink = document.createElement('a');
    nextLink.className = 'next-link';
    nextLink.href = proposalUrl(nextProposal);
    nextLink.textContent = 'Next →';
    nextLink.addEventListener('click', (e) => {
      e.preventDefault();
      page.remove();
      state.currentProjectPage = null;
      openProposalPage(nextProposal);
    });
    headerTop.appendChild(nextLink);
  }

  header.append(headerTop, titleEl, meta);

  const card = createProposalCard(proposal, {
    showAllDetails: true,
    showHeader: false,
  });
  card.classList.add('project-card');

  const body = document.createElement('div');
  body.className = 'project-body';
  body.appendChild(card);
  page.append(header, body);
  document.querySelector('.page-wrap').appendChild(page);

  // Update URL and title only when navigating forward (not on popstate)
  document.title = `${proposal.title} — ${BASE_TITLE}`;
  if (!skipPushState) {
    window.history.pushState(null, '', proposalUrl(proposal) + window.location.hash);
  }
  window.scrollTo(0, 0);

  state.currentProjectPage = page;
}

function closeProjectPage(page) {
  if (page && page.parentNode) {
    page.remove();
  }
  const layout = document.querySelector('.layout');
  layout.style.display = '';
  const heroHeader = document.querySelector('.hero-header');
  if (heroHeader) heroHeader.style.display = '';
  document.body.classList.remove('project-view');
  state.currentProjectPage = null;

  document.title = BASE_TITLE;
  window.history.pushState(null, '', baseUrl());
}

function showLoading(isLoading) {
  if (loadingEl) {
    loadingEl.style.display = isLoading ? 'block' : 'none';
  }
}

function showError(message) {
  if (loadingEl) loadingEl.style.display = 'none';
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.style.display = 'block';
}

function updateProposalCount(visibleCount, totalCount) {
  if (!proposalCountEl) return;
  const safeVisible = typeof visibleCount === 'number' ? visibleCount : 0;
  const safeTotal = typeof totalCount === 'number' ? totalCount : 0;
  proposalCountEl.textContent = `${safeVisible}/${safeTotal}`;
}

