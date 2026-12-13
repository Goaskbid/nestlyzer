// r37: one list of continents for every page that groups countries (owner: "why this dull shit? at least add flags and icons")
export const CONTINENT_OF = {};
export const CONTINENTS = [
  ['Europe', null],
  ['North America', ['CA', 'MX', 'US']], ['Central America and the Caribbean', ['CR', 'DO', 'PA']], ['South America', ['AR', 'BR', 'CL', 'CO', 'EC', 'PE', 'UY']],
  ['Asia', ['BD', 'CN', 'HK', 'IN', 'ID', 'JP', 'KZ', 'MY', 'PK', 'PH', 'KR', 'SG', 'TW', 'TH', 'UZ', 'VN']], ['Oceania', ['AU', 'NZ']],
  ['Middle East', ['BH', 'IR', 'IL', 'JO', 'KW', 'OM', 'QA', 'SA', 'AE']], ['Africa', ['CI', 'EG', 'ET', 'GH', 'KE', 'MA', 'NG', 'ZA']],
];
for (const [g, l] of CONTINENTS) if (l) for (const cc of l) CONTINENT_OF[cc] = g;
export const continentOf = (cc) => CONTINENT_OF[cc] || 'Europe';
