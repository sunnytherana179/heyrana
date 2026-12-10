export const SITE = 'https://heyrana.in';
export const NAME = 'Sunny Rana';
export const TAGLINE = 'Product designer and hardware engineer in Bengaluru';
export const SPOTIFY = 'https://open.spotify.com/track/41zNf8KHZYIYf1wekbvw6s';
export const DITTO = 'https://ditto.fm/tum-aur-hum';
export const GITHUB = 'https://github.com/sunnytherana179';
export const LINKEDIN = 'https://linkedin.com/in/sunnymaheshrana';
export const EMAIL = 'sunnytherana@gmail.com';

export const personLd = {
  '@type': 'Person',
  '@id': `${SITE}/#sunny`,
  name: NAME,
  alternateName: ['Sunny Kumar Rana', 'Sunny Mahesh Rana'],
  url: SITE,
  jobTitle: 'Product Designer and Design Engineer',
  description:
    'Mechanical engineer (B.E.) with 4+ years of hardware experience, product designer from hardware to software, founder, lyricist and songwriter based in Bengaluru, India.',
  worksFor: { '@type': 'Organization', name: 'InfinityX Innovation Pvt Ltd' },
  alumniOf: 'B.E. Mechanical Engineering',
  address: { '@type': 'PostalAddress', addressLocality: 'Bengaluru', addressCountry: 'IN' },
  knowsAbout: ['Mechanical design', 'CAD', 'Battery systems', 'Battery management systems', 'Thermal design', 'Sheet metal design', 'Product design', 'Web design', 'UI/UX', 'Songwriting'],
  sameAs: [GITHUB, LINKEDIN, SPOTIFY, DITTO],
};
