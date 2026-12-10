# Sunny's site

Astro static site: blog, journey timeline, work, music, ideas.

## Publish a new post
1. Add `src/content/blog/my-post.md`:
   ```
   ---
   title: My post
   description: One line summary
   date: 2026-12-10
   tags: [build, update]
   ---
   Write in markdown here.
   ```
2. `git add . && git commit -m "new post" && git push`
3. Cloudflare rebuilds and it goes live in about a minute. Use `draft: true` to hide a post.

Add milestones in `src/content/achievements/`, and projects, products and ideas in `src/content/projects/` (`kind: project | product | idea`).

## Deploy (one time)
1. Create an empty GitHub repo, then:
   `git remote add origin https://github.com/sunnytherana179/heyrana.git && git push -u origin main`
2. Cloudflare dashboard, Workers & Pages, Create, connect the GitHub repo.
   Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
3. Add your domain under the project's Settings, Domains & Routes. `site` is already set to heyrana.in.
4. Spotify link: paste it into `SPOTIFY_URL` in `src/pages/music.astro`.

## Local
`npm install && npm run dev`

## GitHub profile
`github-profile/README.md` is the text for the profile README. Copy it into a public repo named exactly like the GitHub username (`sunnytherana179/sunnytherana179`).

## DXF Opener
Free DXF viewer: `src/dxf/` (parser + viewer, no dependencies), page `src/pages/dxf.astro`, Windows launcher in `exe/` (Go).
Rebuild the .exe and the offline page with `sh exe/build.sh` (needs Node and Go), then commit `public/downloads/`.
