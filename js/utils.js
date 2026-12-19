export function escapeHtml(text = '') {
  const marks = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text).replace(/[&<>"']/g, (mark) => marks[mark]);
}

export function formatText(text = '') {
  return escapeHtml(text).replace(/\n/g, '<br>');
}

export function getDisplayName(proposal) {
  return proposal.name || '';
}
