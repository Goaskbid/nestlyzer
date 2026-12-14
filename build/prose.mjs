/* r38 audit (owner: "audit the entire text and content and remove ... errors"): country names that take "the" in English
   prose. Templates insert country names after a preposition ("in {country}"); this puts the article in once, for every
   page writer (build_site page(), seo_expand page writer). Names at the start of a title or in a list stay as they are. */
const THE = ['United States', 'United Kingdom', 'Netherlands', 'Philippines', 'Czech Republic', 'Dominican Republic', 'United Arab Emirates'];
const RX = new RegExp('\\b(in|of|across|for|from|to|within|than|throughout|around|inside|outside|beyond|over) (' + THE.join('|') + ')\\b', 'g');
export const withArticles = (s) => String(s).replace(RX, '$1 the $2');
