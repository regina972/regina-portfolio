(() => {
  const portrait = document.querySelector('.frame-113480');
  const panel = document.getElementById('portrait-chat');
  const close = panel?.querySelector('.portrait-chat-close');
  const form = document.getElementById('portrait-chat-form');
  const question = document.getElementById('portrait-chat-question');
  const send = panel?.querySelector('.portrait-chat-send');
  const answer = panel?.querySelector('.portrait-chat-answer');
  const error = panel?.querySelector('.portrait-chat-error');
  if (!portrait || !panel || !close || !form || !question || !send || !answer || !error) return;

  const storageKey = 'regina-one-question-answer';
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) showAnswer(saved);
  } catch (_) {}

  function showAnswer(text) {
    answer.textContent = text;
    answer.hidden = false;
    form.hidden = true;
    panel.querySelector('p').textContent = '这是我给你的回答。';
  }

  function openPanel() {
    panel.hidden = false;
    portrait.setAttribute('aria-expanded', 'true');
    (answer.hidden ? question : close).focus();
  }

  function closePanel() {
    panel.hidden = true;
    portrait.setAttribute('aria-expanded', 'false');
    portrait.focus();
  }

  portrait.addEventListener('click', openPanel);
  portrait.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPanel();
    }
  });
  close.addEventListener('click', closePanel);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = question.value.trim();
    if (!text) return;
    error.hidden = true;
    send.disabled = true;
    send.textContent = '思考中…';
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '暂时没能回答，请稍后再试。');
      if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('暂时没能回答，请稍后再试。');
      showAnswer(result.answer.trim());
      try { sessionStorage.setItem(storageKey, result.answer.trim()); } catch (_) {}
    } catch (cause) {
      error.textContent = cause.message || '暂时没能回答，请稍后再试。';
      error.hidden = false;
    } finally {
      send.disabled = false;
      send.textContent = '发送';
    }
  });
})();
