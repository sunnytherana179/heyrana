import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) => {
  const base = site!.toString().replace(/\/$/, '');
  const ai = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent', 'cohere-ai', 'MistralAI-User', 'DuckAssistBot'];
  const body = [
    '# heyrana.in: all search engines and AI crawlers are welcome',
    'User-agent: *', 'Allow: /', '',
    ...ai.flatMap((b) => [`User-agent: ${b}`, 'Allow: /', '']),
    `Sitemap: ${base}/sitemap-index.xml`,
    `# LLM-friendly summary: ${base}/llms.txt`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
