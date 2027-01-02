(() => {
  const portrait = document.querySelector('.frame-113480');
  const prompt = document.getElementById('portrait-prompt');
  const promptText = prompt?.querySelector('.portrait-prompt-text');
  const panel = document.getElementById('portrait-chat');
  const form = document.getElementById('portrait-chat-form');
  const question = document.getElementById('portrait-chat-question');
  const send = panel?.querySelector('.portrait-chat-send');
  const answer = panel?.querySelector('.portrait-chat-answer');
  const error = panel?.querySelector('.portrait-chat-error');
  if (!portrait || !prompt || !promptText || !panel || !form || !question || !send || !answer || !error) return;

  const messages = [
    { text: '如果你想，\n可以和我说说话', color: '#3bad2c', invitation: true },
    { text: '小鸟睡在我的头顶怎么样', color: '#347dd5' },
    { text: '音乐来自于蓝色的星空', color: '#4274c6' },
    { text: '把这束光留在照片里吧', color: '#aa6750' },
    { text: '今天的风有点像一首歌', color: '#7664b5' }
  ];
  let lastMessage = -1;
  let hasClickedPortrait = false;
  let cycleTimer = null;

  const storageKey = 'regina-one-question-answer';
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) showAnswer(saved);
  } catch (_) {}

  function showAnswer(text) {
    answer.textContent = text;
    answer.hidden = false;
    form.hidden = true;
  }

  function scheduleNextMessage() {
    clearTimeout(cycleTimer);
    cycleTimer = setTimeout(() => {
      if (document.hidden || !panel.hidden) scheduleNextMessage();
      else showPrompt();
    }, 20000);
  }

  function showPrompt(index) {
    if (!panel.hidden) return;
    if (index === undefined) {
      const choices = messages.map((_, position) => position).filter(position => position !== lastMessage);
      index = choices[Math.floor(Math.random() * choices.length)];
    }
    lastMessage = index;
    const message = messages[index];
    promptText.textContent = message.text;
    prompt.style.setProperty('--prompt-color', message.color);
    prompt.classList.toggle('is-invitation', !!message.invitation);
    prompt.hidden = false;
    portrait.setAttribute('aria-expanded', 'true');
    scheduleNextMessage();
  }

  function openPanel() {
    if (!prompt.classList.contains('is-invitation')) return;
    clearTimeout(cycleTimer);
    panel.hidden = false;
    prompt.setAttribute('aria-expanded', 'true');
    (answer.hidden ? question : answer).focus();
  }

  function closePanel(dismissPrompt = false) {
    panel.hidden = true;
    prompt.setAttribute('aria-expanded', 'false');
    if (dismissPrompt) {
      prompt.hidden = true;
      portrait.setAttribute('aria-expanded', 'false');
    } else {
      prompt.focus();
    }
    scheduleNextMessage();
  }

  function onPortraitClick() {
    if (!panel.hidden) return;
    showPrompt(hasClickedPortrait ? undefined : 0);
    hasClickedPortrait = true;
  }

  portrait.addEventListener('click', onPortraitClick);
  portrait.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onPortraitClick();
    }
  });
  prompt.addEventListener('click', () => {
    if (prompt.classList.contains('is-invitation')) {
      if (panel.hidden) openPanel();
      else closePanel();
    }
    else showPrompt();
  });
  scheduleNextMessage();
  document.addEventListener('dblclick', event => {
    if (panel.hidden) return;
    if (prompt.contains(event.target) || panel.contains(event.target)) return;
    if (event.target.closest('a, button, input, textarea, select')) return;
    closePanel();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = question.value.trim();
    if (!text) return;
    error.hidden = true;
    send.disabled = true;
    form.setAttribute('aria-busy', 'true');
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
      form.removeAttribute('aria-busy');
    }
  });
})();
