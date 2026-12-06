(function () {
  'use strict';
  const primaryButtonStyle = 'font:inherit;background:#059669;color:#fff;padding:0.55rem 1.1rem;border-radius:8px;font-weight:700;border:none;cursor:pointer;';
  function approvedReviews(reviews) { return (Array.isArray(reviews) ? reviews : []).filter(r => r.status === 'approved').sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)); }
  function stars(rating) { return '★'.repeat(Math.max(0, Math.min(5, Math.round(Number(rating) || 0)))) + '☆'.repeat(5 - Math.max(0, Math.min(5, Math.round(Number(rating) || 0)))); }
  function node(tag, text, parent) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }
  function reviewCard(review, parent) {
    const card = node('article', undefined, parent);
    card.dir = 'rtl'; card.style.cssText = 'padding:1rem;margin-block:0.75rem;border:1px solid var(--border-color, #ddd);border-radius:10px;line-height:1.8;overflow-wrap:anywhere;';
    node('strong', review.author, card);
    node('div', stars(review.rating), card).style.color = '#b77900';
    if (review.verifiedPurchase === true) node('span', 'تەستىقلانغان خېرىدار', card).style.cssText = 'color:#15803d;background:#dcfce7;padding:2px 8px;border-radius:6px;';
    const date = new Date(review.createdAt);
    if (!Number.isNaN(date.getTime())) node('time', date.toLocaleDateString('ug-CN'), card).style.marginInline = '0.5rem';
    node('p', review.comment, card).style.whiteSpace = 'pre-wrap';
    return card;
  }
  async function mountProductReviews(product) {
    const root = document.getElementById('quickViewReviewsSection');
    if (!root) return;
    const generation = {}; root.reviewsGeneration = generation;
    root.replaceChildren(); root.dir = 'rtl'; root.style.lineHeight = '1.8';
    node('h3', 'خېرىدار باھالىرى', root);
    const stats = node('p', '', root);
    const toggle = node('button', 'باھا يېزىش', root); toggle.type = 'button'; toggle.style.cssText = primaryButtonStyle; toggle.setAttribute('aria-expanded', 'false');
    const form = node('form', undefined, root); form.hidden = true;
    form.style.cssText = 'margin-block:1rem;';
    toggle.onclick = () => { form.hidden = !form.hidden; toggle.setAttribute('aria-expanded', String(!form.hidden)); };
    const starGroup = node('div', undefined, form); starGroup.setAttribute('aria-label', 'باھا دەرىجىسى');
    let rating = 5;
    const buttons = [];
    function updateStars() { buttons.forEach((b, i) => { b.textContent = i < rating ? '★' : '☆'; b.setAttribute('aria-pressed', String(i + 1 === rating)); }); }
    for (let i = 1; i <= 5; i++) {
      const b = node('button', '★', starGroup); b.type = 'button'; b.setAttribute('aria-label', `${i} يۇلتۇز`); b.style.cssText = 'font:inherit;font-size:1.6rem;color:#b77900;background:transparent;border:0;cursor:pointer;';
      b.onclick = () => { rating = i; updateStars(); }; buttons.push(b);
    }
    updateStars();
    function field(tag, label, max, required) {
      const wrapper = node('label', label, form); wrapper.style.cssText = 'display:block;margin-block:0.75rem;';
      const input = node(tag, undefined, wrapper); input.maxLength = max; input.required = required; input.style.cssText = 'display:block;width:100%;box-sizing:border-box;font:inherit;padding:0.6rem;border:1px solid #aaa;border-radius:6px;';
      return input;
    }
    const author = field('input', 'ئىسمىڭىز', 40, true); author.minLength = 2; author.autocomplete = 'name';
    const order = field('input', 'زاكاز نومۇرى ياكى تېلېفون (ئىختىيارىي — تەستىقلانغان خېرىدار بەلگىسى ئۈچۈن، ئاشكارىلانمايدۇ)', 40, false);
    const comment = field('textarea', 'تەسىراتىڭىز', 500, true); comment.minLength = 5; comment.rows = 4;
    const submit = node('button', 'باھانى يوللاش', form); submit.type = 'submit'; submit.style.cssText = primaryButtonStyle + 'background:#0f172a;';
    const feedback = node('p', '', form); feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite');
    form.onsubmit = async event => {
      event.preventDefault(); if (submit.disabled) return;
      submit.disabled = true; submit.textContent = 'يوللىنىۋاتىدۇ…'; feedback.textContent = '';
      try {
        const response = await fetch('/api/product-reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'submit', productId: product.id, author: author.value, rating, comment: comment.value, orderOrPhone: order.value }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'باھا يوللانمىدى، قايتا سىناڭ.');
        form.reset(); rating = 5; updateStars(); feedback.textContent = result.message;
      } catch { feedback.textContent = 'باھا يوللانمىدى، ئۇلىنىش ۋە كىرگۈزگەن مەزمۇننى تەكشۈرۈپ قايتا سىناڭ.'; }
      finally { submit.disabled = false; submit.textContent = 'باھانى يوللاش'; }
    };
    const list = node('div', undefined, root);
    function render(reviews) {
      reviews = approvedReviews(reviews); list.replaceChildren();
      const average = reviews.length ? reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length : 0;
      stats.textContent = `${stars(average)} ${average.toFixed(1)} — ${reviews.length} باھا`;
      if (!reviews.length) node('p', 'بۇ مەھسۇلاتقا تېخى باھا يېزىلمىدى', list);
      reviews.forEach(r => reviewCard(r, list));
    }
    render(product.translations?.ug_reviews);
    try {
      const response = await fetch(`/api/product-reviews?productId=${encodeURIComponent(product.id)}`);
      if (!response.ok) return;
      const result = await response.json();
      if (root.reviewsGeneration === generation && root.isConnected !== false) render(result.reviews);
    } catch { /* Retain approved cached reviews while offline. */ }
  }
  const api = { mountProductReviews, approvedReviews, stars, reviewCard };
  if (typeof window !== 'undefined') window.TeklimakanReviews = { mountProductReviews };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
