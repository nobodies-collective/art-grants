import { fetchList } from './data.js';
import { initUI } from './ui.js';

// Start loading at once, without waiting for the page.
const list = fetchList();
list.catch(() => {}); // shown on the page by ui.js

document.addEventListener('DOMContentLoaded', () => initUI(list));
