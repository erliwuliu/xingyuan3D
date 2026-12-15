// 前端调用封装：只把「天体名称 + 参数」发给同源后端代理 /api/describe，
// 由服务端持有密钥调用大模型，并以 SSE 流式返回；前端逐段回调实现打字机效果。
// 任何失败 / 超时都返回 null，调用方回退到原始固定文案。

const DEFAULT_ENDPOINT = import.meta.env.VITE_LLM_ENDPOINT || '/api/describe';
const DEFAULT_TIMEOUT = 20000;
const MAX_CHARS = 80;

function normalize(text) {
  if (typeof text !== 'string') return null;
  const out = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^["“'「『\s]+|["”'」』\s]+$/g, '')
    .trim();
  return out || null;
}

/**
 * 流式生成天体介绍（≤80 字口语化）。
 * @param {object} body 需要包含 name / en / type / stats
 * @param {{onDelta?: (partial: string) => void, timeout?: number, endpoint?: string}} [options]
 * @returns {Promise<string|null>} 成功返回完整文本，失败 / 超时返回 null
 */
export async function streamIntro(body, options = {}) {
  if (!body || !body.name) return null;
  const { onDelta } = options;
  const endpoint = options.endpoint || DEFAULT_ENDPOINT;
  const timeout = options.timeout || DEFAULT_TIMEOUT;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), timeout);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: body.name,
        en: body.en || '',
        type: body.type || '',
        stats: Array.isArray(body.stats) ? body.stats : [],
      }),
      signal: controller?.signal,
    });
    if (!response.ok) return null;

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    // 未配置 / 上游失败时服务端返回 JSON，这里直接回退。
    if (contentType.includes('application/json')) {
      const data = await response.json().catch(() => null);
      const text = normalize(data?.text);
      if (text && onDelta) onDelta(text);
      return text;
    }

    if (!response.body) return null;

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let acc = '';
    let errored = false;
    let finished = false;

    while (!finished) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let index;
      while ((index = buffer.indexOf('\n\n')) >= 0) {
        const frame = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        for (const line of frame.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          let event;
          try { event = JSON.parse(payload); } catch { continue; }
          if (event.error) { errored = true; continue; }
          if (typeof event.delta === 'string' && event.delta) {
            acc += event.delta;
            if (acc.length > MAX_CHARS) acc = acc.slice(0, MAX_CHARS);
            if (onDelta) onDelta(acc);
            if (acc.length >= MAX_CHARS) { finished = true; break; }
          }
        }
        if (finished) break;
      }
    }
    try { await reader.cancel(); } catch { /* ignore */ }

    if (errored && !acc) return null;
    const text = normalize(acc);
    return text;
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 兼容旧调用名（非流式语义也能拿到完整文本）。
export async function generateIntro(body, options = {}) {
  return streamIntro(body, options);
}

export function getIntroEndpoint() {
  return DEFAULT_ENDPOINT;
}
