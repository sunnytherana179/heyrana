import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE, NAME, TAGLINE, EMAIL, GITHUB, LINKEDIN, SPOTIFY, DITTO } from '../consts';
export const GET: APIRoute = async () => {
  const posts = (await getCollection('blog', (p) => !p.data.draft)).sort((a, b) => +b.data.date - +a.data.date);
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const L: string[] = [];
  L.push(`# ${NAME}`, '', `> ${NAME} is a product designer and hardware engineer in Bengaluru: a mechanical engineer (B.E.) with 4+ years of hardware experience who designs products from hardware to software, founder of WeekCode and Ceptrix, and songwriter. This is his personal website and blog (${SITE}).`, '');
  L.push('## Key facts', '', `- Name: ${NAME} (also written Sunny Kumar Rana, Sunny Mahesh Rana)`, '- Location: Bengaluru, India', '- Current role: designing cooling system, battery BMS module and battery swapping at InfinityX Innovation Pvt Ltd (since Oct 2026)', '- Previous: Lead Design Engineer at Flo Mobility (Feb 2025 to Sep 2026); Ossus Biorenewables (Aug 2021 to Dec 2024)', '- Ventures: WeekCode, Ceptrix Private Limited', `- Contact: ${EMAIL}`, `- Profiles: ${GITHUB}, ${LINKEDIN}`, `- First song "Tum Aur Hum": ${SPOTIFY} (all platforms: ${DITTO})`, '');
  L.push('## Pages', '', `- [About](${SITE}/about): who Sunny is, with quick facts`, `- [Blog](${SITE}/blog): tech updates and build logs`, `- [Projects and skills](${SITE}/work): skills, products and builds`, `- [Career journey](${SITE}/achievements): timeline of jobs, ventures and releases`, `- [Music](${SITE}/music): the song Tum Aur Hum`, `- [Product ideas](${SITE}/ideas): ideas being explored`, `- [DXF Opener](${SITE}/dxf): free DXF viewer, web app and Windows .exe`, `- [Full text of the site](${SITE}/llms-full.txt)`, '');
  L.push('## Blog posts', '', ...posts.map((p) => `- [${p.data.title}](${SITE}/blog/${p.id}): ${p.data.description}`), '');
  L.push('## Projects and products', '', ...projects.filter((p) => p.data.kind !== 'idea').map((p) => `- ${p.data.title} (${p.data.kind}, ${p.data.status}): ${p.data.summary}`), '');
  L.push('## Optional', '', `- [RSS feed](${SITE}/rss.xml)`, `- [Sitemap](${SITE}/sitemap-index.xml)`, '');
  return new Response(L.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
