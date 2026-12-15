// Cloudflare Pages Function：路由 /api/describe
// 在 Cloudflare Pages 上提供与 server.mjs 相同的流式 AI 讲解接口。
// 密钥通过 Pages 项目环境变量（Secrets）注入：LLM_BASE_URL / LLM_API_KEY / LLM_MODEL。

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

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestPost({ request, env }) {
  const baseUrl = env.LLM_BASE_URL || env.MAAS_BASE_URL || '';
  const apiKey = env.LLM_API_KEY || env.MAAS_API_KEY || '';
  const model = env.LLM_MODEL || env.MAAS_MODEL || '';
  if (!baseUrl || !apiKey || !model) {
    return json({ text: null, error: 'llm_not_configured' });
  }

  let payload = {};
  try { payload = await request.json(); } catch { payload = {}; }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  let upstream;
  try {
    upstream = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: buildMessages(payload),
        temperature: 0.9,
        max_tokens: 240,
        stream: true,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    return json({ text: null, error: 'proxy_error' });
  }

  if (!upstream.ok || !upstream.body) {
    clearTimeout(timer);
    return json({ text: null, error: `upstream_${upstream.status}` });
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
    } catch (error) {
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
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export async function onRequestGet() {
  return json({ ok: true, endpoint: '/api/describe', method: 'POST' });
}