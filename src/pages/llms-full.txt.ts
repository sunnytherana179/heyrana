import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE, NAME } from '../consts';
export const GET: APIRoute = async () => {
  const posts = (await getCollection('blog', (p) => !p.data.draft)).sort((a, b) => +b.data.date - +a.data.date);
  const ach = (await getCollection('achievements')).sort((a, b) => +b.data.date - +a.data.date);
  const proj = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const L: string[] = [`# ${NAME}: full site content`, '', `Source: ${SITE}`, ''];
  L.push('## Career journey', '');
  ach.forEach((a) => L.push(`### ${a.data.title} (${a.data.label ?? a.data.date.toISOString().slice(0, 7)})`, a.data.summary, ''));
  L.push('## Projects, products and ideas', '');
  proj.forEach((p) => L.push(`### ${p.data.title} (${p.data.kind}, ${p.data.status})`, p.data.summary, ''));
  L.push('## Blog posts', '');
  posts.forEach((p) => L.push(`### ${p.data.title}`, `URL: ${SITE}/blog/${p.id}`, `Date: ${p.data.date.toISOString().slice(0, 10)}`, `Tags: ${p.data.tags.join(', ')}`, '', p.body ?? '', ''));
  return new Response(L.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
