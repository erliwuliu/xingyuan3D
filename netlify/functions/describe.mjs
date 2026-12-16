// Netlify Function：/api/describe
// 通过 netlify.toml 将 /api/describe 重写到本函数（/.netlify/functions/describe）。
// 密钥只从 Netlify 站点环境变量读取：LLM_BASE_URL / LLM_API_KEY / LLM_MODEL。

const SYSTEM_PROMPT =
  '你是一名中文天文科普讲解员。请用口语化、亲切、准确的中文为给定天体写一段简短介绍。' +
  '要求：不超过80个汉字（宁短勿长）；不要以“这是”“本文将”“让我们”等开头；' +
  '不要使用 Markdown、列表、引号或任何前后缀，只输出这段介绍本身。';

function buildMessages(payload = {}) {
  const stats = Array.isArray(payload.stats)
    ? payload.stats.filter((s) => s && s.label && s.value).map((s) => `${s.label}：${s.value}`).join('；')
    : '';
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `天体名称：${payload.name || '未知'}（${payload.en || ''}）；类型：${payload.type || '未知'}；参数：${stats || '无'}。请生成一段不超过80个汉字的口语化介绍。`,
    },
  ];
}

function json(data) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

// 防重复拼接：支持 Base URL、带 /v1，或直接填完整 /chat/completions 端点。
function buildChatUrl(baseUrl) {
  const base = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!base) return '';
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

function buildChatBody(payload, model) {
  return {
    model,
    messages: buildMessages(payload),
    temperature: 0.9,
    max_tokens: 200,
    stream: true,
  };
}

export default async function handler(request) {
  const env = process.env;
  const baseUrl = env.LLM_BASE_URL || env.MAAS_BASE_URL || '';
  const apiKey = env.LLM_API_KEY || env.MAAS_API_KEY || '';
  const model = env.LLM_MODEL || env.MAAS_MODEL || '';

  // 浏览器打开该函数的 GET 地址可查看最终请求 URL（不含 Key），便于核对 /v1 是否重复。
  if (request.method === 'GET') {
    return json({ ok: true, url: buildChatUrl(baseUrl), model, hasKey: !!apiKey });
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ text: null, error: 'method_not_allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  if (!baseUrl || !apiKey || !model) {
    return json({ text: null, error: 'llm_not_configured' });
  }

  let payload = {};
  try { payload = await request.json(); } catch { payload = {}; }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000); // 留出余量，Netlify 免费函数约 10s 超时

  let upstream;
  const url = buildChatUrl(baseUrl);
  const body = buildChatBody(payload, model);
  console.log(`[llm] POST ${url} model=${model} stream=true`);
  if (String(env.LLM_DEBUG || '').trim() === '1') {
    console.log('[llm] request body:', JSON.stringify(body));
  }
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    console.error(`[llm] request failed @ ${url}: ${error?.message || error}`);
    return json({ text: null, error: 'proxy_error', detail: String(error?.message || error).slice(0, 300) });
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => '');
    console.error(`[llm] upstream ${upstream.status} @ ${url}: ${detail.slice(0, 800)}`);
    clearTimeout(timer);
    return json({ text: null, error: `upstream_${upstream.status}`, detail: detail.slice(0, 400) });
  }

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const writeSse = (obj) => writer.write(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

  (async () => {
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let index;
        while ((index = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, index).trim();
          buffer = buffer.slice(index + 1);
          if (!line || !line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (!dataStr || dataStr === '[DONE]') continue;
          let obj;
          try { obj = JSON.parse(dataStr); } catch { continue; }
          const delta = obj?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta) {
            await writeSse({ delta });
          }
        }
      }
      await writeSse({ done: true });
    } catch {
      try { await writeSse({ error: 'stream_error' }); } catch { /* client gone */ }
    } finally {
      clearTimeout(timer);
      try { await writer.close(); } catch { /* ignore */ }
    }
  })();

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}