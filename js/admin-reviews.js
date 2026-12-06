(function () {
  'use strict';
  let reviews = [], filter = 'pending', generation = 0;
  const labels = { pending: 'تەستىق كۈتۈۋاتقان', approved: 'تەستىقلانغان', rejected: 'رەت قىلىنغان' };
  function node(tag, text, parent) {
    const el = document.createElement(tag); if (text !== undefined) el.textContent = text;
    if (parent) parent.appendChild(el); return el;
  }
  function render() {
    document.querySelectorAll('[data-review-filter]').forEach(button => {
      const active = button.dataset.reviewFilter === filter;
      button.setAttribute('aria-pressed', String(active));
      button.style.cssText = `font:inherit;font-weight:700;padding:0.55rem 1.1rem;border-radius:8px;border:1px solid #2563eb;cursor:pointer;background:${active ? '#2563eb' : '#fff'};color:${active ? '#fff' : '#2563eb'};`;
    });
    const list = document.getElementById('adminReviewsList'); if (!list) return;
    list.replaceChildren();
    const selected = reviews.filter(r => filter === 'all' || r.status === filter);
    if (!selected.length) node('p', 'بۇ تۈردە باھا يوق.', list);
    selected.forEach(review => {
      const card = node('article', undefined, list); card.dir = 'rtl'; card.style.cssText = 'border:1px solid var(--border-color,#ddd);padding:1rem;margin-block:1rem;border-radius:10px;line-height:1.8;overflow-wrap:anywhere;';
      node('h3', review.productName, card);
      node('strong', review.author, card);
      node('p', `${review.rating}/5 — ${labels[review.status] || ''}`, card).style.color = '#b77900';
      if (review.verifiedPurchase === true) node('span', 'تەستىقلانغان خېرىدار', card).style.color = '#15803d';
      const date = new Date(review.createdAt); if (!Number.isNaN(date.getTime())) node('p', date.toLocaleDateString('ug-CN'), card);
      node('p', review.comment, card).style.whiteSpace = 'pre-wrap';
      const feedback = node('p', '', card); feedback.setAttribute('role', 'status');
      const buttons = [];
      for (const [decision, label] of [['approve', 'تەستىقلاش'], ['reject', 'رەت قىلىش'], ['delete', 'ئۆچۈرۈش']]) {
        const color = { approve: '#16a34a', reject: '#d97706', delete: '#dc2626' }[decision];
        const button = node('button', label, card); button.type = 'button'; button.style.cssText = `font:inherit;font-weight:700;margin-inline-end:0.5rem;margin-block:0.25rem;background:${color};color:#fff;padding:0.4rem 0.85rem;border-radius:8px;border:none;cursor:pointer;`; buttons.push(button);
        button.onclick = async () => {
          buttons.forEach(b => { b.disabled = true; });
          try {
            const response = await fetch('/api/product-reviews', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'moderate', productId: review.productId, reviewId: review.id, decision }) });
            const result = await response.json(); if (!response.ok) throw new Error(result.error || 'ئۆزگەرتىش مەغلۇپ بولدى.');
            await loadAdminReviews();
            if (window.TeklimakanSupabase) window.TeklimakanSupabase.invalidateProductsCache();
          } catch { feedback.textContent = 'ئۆزگەرتىش مەغلۇپ بولدى، كىرىش ھالىتىنى تەكشۈرۈپ قايتا سىناڭ.'; }
          finally { buttons.forEach(b => { b.disabled = false; }); }
        };
      }
    });
  }
  async function loadAdminReviews(silent = false) {
    const current = ++generation;
    try {
      const response = await fetch('/api/product-reviews?mode=admin', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('LOAD');
      const result = await response.json(); if (current !== generation) return;
      reviews = Array.isArray(result.reviews) ? result.reviews : [];
      for (const key of ['pending', 'approved', 'verified', 'total']) {
        const el = document.getElementById(`reviewsCount-${key}`); if (el) el.textContent = String(result.counts[key] || 0);
      }
      const badge = document.getElementById('menuPendingReviewsBadge');
      if (badge) { badge.textContent = String(result.counts.pending || 0); badge.style.display = result.counts.pending ? 'inline-block' : 'none'; }
      render();
    } catch {
      const list = document.getElementById('adminReviewsList');
      if (list && !silent && current === generation) { list.replaceChildren(); node('p', 'باھالار يۈكلەنمىدى، باشقۇرغۇچى سۈپىتىدە قايتا كىرىپ سىناڭ.', list); }
    }
  }
  if (typeof window !== 'undefined') window.loadAdminReviews = loadAdminReviews;
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-review-filter]').forEach(button => { button.onclick = () => { filter = button.dataset.reviewFilter; render(); }; });
    render();
    const refresh = document.getElementById('refreshAdminReviews'); if (refresh) refresh.onclick = () => loadAdminReviews();
    loadAdminReviews(true);
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = { loadAdminReviews };
})();
