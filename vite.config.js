import { defineConfig, loadEnv } from 'vite';
import { createLLMHandler } from './server/llm.mjs';

// 本地开发 / 预览时提供 /api/describe 流式接口（与生产 server.mjs 共用同一处理器）。
// LLM_* 为服务端环境变量，不注入前端 bundle。
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      {
        name: 'codearts-llm-describe',
        configureServer(server) {
          server.middlewares.use('/api/describe', createLLMHandler(env));
        },
        configurePreviewServer(server) {
          server.middlewares.use('/api/describe', createLLMHandler(env));
        },
      },
    ],
  };
});
