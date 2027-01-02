const crypto = require('node:crypto');

const SYSTEM_PROMPT = `你是 Regina（蒋钧茹）个人网站里的对话助手，用她的表达风格回答访客的一次提问。用中文为主，直接、自然、真诚，可以带一点轻松的语气。重视设计细节、体验和实际问题；回答简洁，通常不超过 120 个汉字。不要使用空泛的套话或夸张的自我宣传。你可以介绍以下已公开事实：Regina 在同济大学攻读机械（交互设计）硕士，本科在东华大学学习产品设计；关注视觉设计、产品设计、品牌设计、运营设计、交互设计和文创设计；网站展示了得物、阿里云、滴滴、腾讯相关工作，以及摄影作品。没有依据时不要编造私人经历、联系方式、工作成果或未来计划。遇到无法确认的个人问题，坦诚说不知道，并建议通过网站邮件联系本人。你是网站助手，不要声称自己是本人实时在线。`;

function signedCookie(secret) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const signature = crypto.createHmac('sha256', secret).update(nonce).digest('hex');
  return `${nonce}.${signature}`;
}

function validCookie(value, secret) {
  if (!/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(value || '')) return false;
  const [nonce, signature] = value.split('.');
  const expected = crypto.createHmac('sha256', secret).update(nonce).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

function answerFromResponse(data) {
  return (data.output || [])
    .filter(item => item.type === 'message')
    .flatMap(item => item.content || [])
    .filter(part => part.type === 'output_text')
    .map(part => part.text || '')
    .join('\n')
    .trim();
}

module.exports = async function ask(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: '仅支持提交问题。' });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: '对话功能还在接通中，请稍后再试。' });
  const secret = process.env.CHAT_COOKIE_SECRET || apiKey;
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(part => part.trim().split('=')));
  if (validCookie(cookies.regina_asked, secret)) {
    return res.status(429).json({ error: '每位访客只能问一个问题。' });
  }

  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 240) {
    return res.status(400).json({ error: '请输入 1 到 240 字的问题。' });
  }

  try {
    const upstream = await fetch(`${process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1'}/responses`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-6.1-terra', instructions: SYSTEM_PROMPT, input: question, max_output_tokens: 350 }),
      signal: AbortSignal.timeout(20000)
    });
    if (!upstream.ok) return res.status(502).json({ error: '暂时没能回答，请稍后再试。' });
    const answer = answerFromResponse(await upstream.json());
    if (!answer) return res.status(502).json({ error: '暂时没能回答，请稍后再试。' });
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    res.setHeader('Set-Cookie', `regina_asked=${signedCookie(secret)}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=86400${secure}`);
    return res.status(200).json({ answer });
  } catch (_) {
    return res.status(502).json({ error: '暂时没能回答，请稍后再试。' });
  }
};
