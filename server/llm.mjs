// 共用的 LLM 流式处理器：被 vite 开发/预览服务与生产 server.mjs 复用。
// 密钥只从服务端环境变量读取（LLM_BASE_URL / LLM_API_KEY / LLM_MODEL），不会出现在前端。

export function buildMessages(payload = {}) {
  const stats = Array.isArray(payload.stats)
    ? payload.stats.filter((s) => s && s.label && s.value).map((s) => `${s.label}：${s.value}`).join('；')
    : '';
  return [
    {
      role: 'system',
      content:
        '你是一名中文天文科普讲解员。请用口语化、亲切、准确的中文为给定天体写一段简短介绍。' +
        '要求：不超过80个汉字（宁短勿长）；不要以“这是”“本文将”“让我们”等开头；' +
        '不要使用 Markdown、列表、引号或任何前后缀，只输出这段介绍本身。',
    },
    {
      role: 'user',
      content: `天体名称：${payload.name || '未知'}（${payload.en || ''}）；类型：${payload.type || '未知'}；参数：${stats || '无'}。请生成一段不超过80个汉字的口语化介绍。`,
    },
  ];
}

function writeSse(res, obj) {
  res.write(`data: ${JSON.stringify(obj)}\n\n`);
}

// 拼接最终 Chat Completions 地址：允许填 Base URL、带 /v1，或直接填完整端点；
// 已经以 /chat/completions 结尾时不再重复拼接（避免 /v1/chat/completions/chat/completions）。
export function buildChatUrl(baseUrl) {
  const base = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!base) return '';
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

export function buildChatBody(payload, model, maxTokens = 200) {
  return {
    model,
    messages: buildMessages(payload),
    temperature: 0.9,
    max_tokens: maxTokens,
    stream: true,
  };
}

export function createLLMHandler(env = process.env) {
  return async function handler(req, res) {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ text: null, error: 'method_not_allowed' }));
      return;
    }

    const baseUrl = env.LLM_BASE_URL || env.MAAS_BASE_URL || '';
    const apiKey = env.LLM_API_KEY || env.MAAS_API_KEY || '';
    const model = env.LLM_MODEL || env.MAAS_MODEL || '';
    if (!baseUrl || !apiKey || !model) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ text: null, error: 'llm_not_configured' }));
      return;
    }

    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });

    req.on('end', async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const payload = JSON.parse(raw || '{}');
        const url = buildChatUrl(baseUrl);
        const body = buildChatBody(payload, model);
        console.log(`[llm] POST ${url} model=${model} stream=true`);
        if (String(env.LLM_DEBUG || '').trim() === '1') {
          console.log('[llm] request body:', JSON.stringify(body));
        }
        const upstream = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!upstream.ok || !upstream.body) {
          const detail = await upstream.text().catch(() => '');
          console.error(`[llm] upstream ${upstream.status} @ ${url}: ${detail.slice(0, 800)}`);
          clearTimeout(timer);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ text: null, error: `upstream_${upstream.status}`, detail: detail.slice(0, 400) }));
          return;
        }

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });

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
                writeSse(res, { delta });
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }

        writeSse(res, { done: true });
        res.end();
      } catch (error) {
        clearTimeout(timer);
        if (res.headersSent) {
          try {
            writeSse(res, { error: 'stream_error' });
            res.end();
          } catch { /* ignore */ }
        } else {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ text: null, error: 'proxy_error' }));
        }
      }
    });
  };
}
