#!/usr/bin/env python3
"""2.15.30 politics tab: state structure (federal ... centralised), memberships, trade blocs and selected agreements
for every Nestlyzer country. Public facts, compiled by hand from treaty and organisation member lists as of June 2026 (each
organisation's official member page is named in ORGS). Live parts (who governs, parties, seats) come from Wikidata
(CC0) in the visitor's browser. Writes data/politics.json. Nothing here is scored.
    python3 build/build_politics.py"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QID = dict(AE='Q878', AL='Q222', AR='Q414', AT='Q40', AU='Q408', BE='Q31', BG='Q219', BR='Q155', CA='Q16', CH='Q39', CN='Q148', CO='Q739',
           CY='Q229', CZ='Q213', DE='Q183', DK='Q35', EE='Q191', EG='Q79', EL='Q41', ES='Q29', FI='Q33', FR='Q142', HK='Q8646', HR='Q224',
           HU='Q28', ID='Q252', IE='Q27', IL='Q801', IN='Q668', IS='Q189', IT='Q38', JP='Q17', KR='Q884', LI='Q347', LT='Q37', LU='Q32',
           LV='Q211', MA='Q1028', MK='Q221', MT='Q233', MX='Q96', MY='Q833', NL='Q55', NO='Q20', NZ='Q664', PH='Q928', PL='Q36', PT='Q45',
           RO='Q218', RS='Q403', RU='Q159', SA='Q851', SE='Q34', SG='Q334', SI='Q215', SK='Q214', TH='Q869', TR='Q43', TW='Q865', UK='Q145',
           US='Q30', VN='Q881', ZA='Q258')
ISO2 = {'EL': 'GR', 'UK': 'GB'}
# state structure: 1 centralised unitary, 2 decentralised unitary, 3 regionalised (strong regions or devolution), 4 federal
S = {4: 'AE AR AT AU BE BR CA CH DE IN MX MY RU US', 3: 'ES IT UK ZA', 2: 'CO CZ DK FI FR ID JP KR LI NL NO PH PL PT SE HK',
     1: 'AL BG CN CY EE EG EL HR HU IE IL IS LT LU LV MA MK MT NZ RO RS SA SG SI SK TH TR TW VN'}
NOTE = {
 'CH': 'Cantons and municipalities set most income and property tax, schools and police; national referendums several times a year.',
 'DE': 'The 16 Länder run schools, police and local planning; municipalities set business tax (Gewerbesteuer) multipliers.',
 'US': 'States set income and sales tax, labour, licensing and much of daily law; cities and counties add property tax.',
 'AT': 'Nine Länder with own parliaments; tax is mostly federal, Länder run schools, housing subsidies and planning.',
 'BE': 'Regions and language communities run economy, housing, schools and environment; three different regional rule books.',
 'CA': 'Provinces run health, education and add their own income tax; Quebec has its own civil law.',
 'AU': 'States run schools, hospitals, police and property taxes such as stamp duty and land tax.',
 'IN': 'States set many taxes (GST shared), land, labour and business licensing; rules differ widely by state.',
 'BR': 'States set the ICMS sales tax and run security; municipalities set service and property tax.',
 'MX': 'States have own congresses and some taxes; much revenue is federal and shared.',
 'AR': 'Provinces collect turnover tax and own natural resources.', 'MY': 'States control land and religious affairs; tax is federal.',
 'RU': 'Formally federal; in practice power is concentrated in the federal centre.',
 'AE': 'Seven emirates each run own courts, land and business licensing; free zones have own rules.',
 'ES': 'Autonomous communities run health and schools and set part of income, wealth and inheritance tax; Basque Country and Navarre collect their own taxes.',
 'IT': 'Regions run health care and add an income tax surcharge; five regions have special autonomy.',
 'UK': 'Scotland, Wales and Northern Ireland have devolved parliaments; Scotland sets its own income tax bands.',
 'ZA': 'Nine provinces with own legislatures run schools and health; tax is national.',
 'FR': 'Unitary with elected regions, departments and communes; tax and law are mostly national.',
 'HK': 'Special Administrative Region of China with its own law, tax system, currency and customs territory.',
 'LI': 'Principality; the eleven municipalities set a local income tax surcharge.',
 'CN': 'Unitary one-party state; provinces implement central policy.', 'VN': 'Unitary one-party state.',
 'SA': 'Absolute monarchy; regions administer central policy.', 'SG': 'City state: one level of government.',
 'SE': 'Municipalities set most of the income tax.', 'DK': 'Municipalities set most of the income tax.', 'FI': 'Municipalities set a flat local income tax.',
 'NO': 'Municipalities run schools and services; tax rates mostly national.', 'NL': 'Municipalities set property tax (OZB).',
 'PT': 'Azores and Madeira are autonomous regions with lower taxes.', 'JP': 'Prefectures and municipalities add a local inhabitant tax.',
 'KR': 'Provinces and cities add a local income tax.', 'PL': 'Self-governing voivodeships, counties and municipalities share income tax revenue.',
 'CZ': 'Fourteen self-governing regions; tax is national.', 'CO': 'Departments and municipalities with elected governors and mayors.',
 'ID': 'Regions have wide autonomy since 2001; Aceh and the Papua provinces have special status.', 'PH': 'Local governments have own taxing powers; Bangsamoro is autonomous.',
}
ORGS = {  # code: (name, group, what it means for residents, what it means for businesses, official member list)
 'EU': ('European Union', 'market', 'EU citizens can live, work and study here without a permit.', 'Single market: no customs or tariffs with the other 26 member states; one set of product rules.', 'european-union.europa.eu'),
 'EZ': ('Euro area', 'money', 'Pays in euro: no exchange cost or currency risk with 20 other euro countries.', 'No currency risk in trade within the euro area; ECB interest rates.', 'ecb.europa.eu'),
 'SCH': ('Schengen area', 'mobility', 'No passport checks at borders with the other Schengen countries.', 'Staff and goods cross internal borders without checks.', 'home-affairs.ec.europa.eu'),
 'EEA': ('European Economic Area', 'market', 'EU and EEA citizens can live and work here.', 'Full access to the EU single market for goods, services, capital and people.', 'efta.int'),
 'EFTA': ('EFTA', 'trade', 'EFTA citizens can move freely among member states.', 'Free trade agreements with about 40 partners on top of national deals.', 'efta.int'),
 'EUCU': ('EU customs union', 'trade', '', 'Industrial goods move to and from the EU without tariffs.', 'trade.ec.europa.eu'),
 'EUC': ('EU candidate country', 'market', 'On the path to EU membership.', 'EU accession talks: rules are being aligned with the EU.', 'enlargement.ec.europa.eu'),
 'NATO': ('NATO', 'security', 'Collective defence: an attack on one member counts as an attack on all.', 'Part of the NATO security umbrella.', 'nato.int'),
 'OECD': ('OECD', 'standards', 'OECD statistics, schooling (PISA) and tax transparency standards apply.', 'OECD investment, anti-bribery and tax rules (including the 15% global minimum tax).', 'oecd.org'),
 'G7': ('G7', 'forum', '', 'One of the seven largest advanced economies.', 'g7'),
 'G20': ('G20', 'forum', '', 'One of the 20 largest economies.', 'g20.org'),
 'BRICS': ('BRICS', 'forum', '', 'Emerging-economy group with its own New Development Bank.', 'brics'),
 'ASEAN': ('ASEAN', 'trade', 'Visa-free short stays across ASEAN for ASEAN citizens.', 'ASEAN Free Trade Area: almost no tariffs among ten member states.', 'asean.org'),
 'USMCA': ('USMCA / CUSMA', 'trade', '', 'Tariff-free trade across the United States, Mexico and Canada under rules of origin.', 'ustr.gov'),
 'MERCOSUR': ('Mercosur', 'trade', 'Mercosur residence agreement: nationals of member states can live and work here.', 'Customs union with a common external tariff.', 'mercosur.int'),
 'PA': ('Pacific Alliance', 'trade', 'Visa-free travel among member states.', 'Free trade among Chile, Colombia, Mexico and Peru.', 'alianzapacifico.net'),
 'CPTPP': ('CPTPP', 'trade', '', 'Tariff cuts and digital trade rules with 11 Pacific partners and the UK.', 'mfat.govt.nz'),
 'RCEP': ('RCEP', 'trade', '', 'The largest free trade area by population: ASEAN, China, Japan, Korea, Australia and New Zealand.', 'rcepsec.org'),
 'APEC': ('APEC', 'forum', '', 'Asia-Pacific forum; APEC Business Travel Card for faster entry.', 'apec.org'),
 'GCC': ('Gulf Cooperation Council', 'market', 'GCC citizens can live and work in any member state.', 'Gulf common market and customs union.', 'gcc-sg.org'),
 'EAEU': ('Eurasian Economic Union', 'market', 'Common labour market with Armenia, Belarus, Kazakhstan and Kyrgyzstan.', 'Customs union with the other members.', 'eaeunion.org'),
 'SCO': ('Shanghai Cooperation Organisation', 'security', '', 'Eurasian security and economic cooperation.', 'sectsco.org'),
 'CW': ('Commonwealth', 'forum', 'Commonwealth ties: English-language law and education links.', 'Common-law heritage in most members.', 'thecommonwealth.org'),
 'AFCFTA': ('African Continental Free Trade Area', 'trade', '', 'Tariffs are being removed across the African continent.', 'au-afcfta.org'),
 'SACU': ('Southern African Customs Union', 'trade', '', 'Customs union with Botswana, Eswatini, Lesotho and Namibia.', 'sacu.int'),
}
E = lambda s: s.split()
M = {
 'EU': E('AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'),
 'EZ': E('AT BE BG CY DE EE EL ES FI FR HR IE IT LT LU LV MT NL PT SI SK'),
 'SCH': E('AT BE BG CH CZ DE DK EE EL ES FI FR HR HU IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK'),
 'EEA': E('IS LI NO'), 'EFTA': E('CH IS LI NO'), 'EUCU': E('TR'), 'EUC': E('AL MK RS TR'),
 'NATO': E('AL BE BG CA CZ DE DK EE EL ES FI FR HR HU IS IT LT LU LV MK NL NO PL PT RO SE SI SK TR UK US'),
 'OECD': E('AT AU BE CA CH CO CZ DE DK EE EL ES FI FR HU IE IL IS IT JP KR LT LU LV MX NL NO NZ PL PT SE SI SK TR UK US'),
 'G7': E('CA DE FR IT JP UK US'), 'G20': E('AR AU BR CA CN DE FR ID IN IT JP KR MX RU SA TR UK US ZA'),
 'BRICS': E('AE BR CN EG ID IN RU ZA'), 'ASEAN': E('ID MY PH SG TH VN'), 'USMCA': E('CA MX US'), 'MERCOSUR': E('AR BR'),
 'PA': E('CO MX'), 'CPTPP': E('AU CA JP MX MY NZ SG UK VN'), 'RCEP': E('AU CN ID JP KR MY NZ PH SG TH VN'),
 'APEC': E('AU CA CN HK ID JP KR MX MY NZ PH RU SG TH TW US VN'), 'GCC': E('AE SA'), 'EAEU': E('RU'), 'SCO': E('CN IN RU'),
 'CW': E('AU CA CY IN MT MY NZ SG UK ZA'), 'AFCFTA': E('EG ZA'), 'SACU': E('ZA'),
}
# selected bilateral or regional trade agreements in force (June 2026), beyond the blocs above
FTA = {
 'EU': ['EU–Japan EPA', 'EU–Korea FTA', 'EU–Canada CETA (provisional)', 'EU–UK Trade and Cooperation Agreement', 'EU–Switzerland bilateral agreements', 'EU–Singapore FTA', 'EU–Vietnam FTA', 'EU–New Zealand FTA', 'EU–Mexico Global Agreement', 'EU–Colombia/Peru/Ecuador FTA', 'EU–Southern Africa EPA', 'EU–Turkey customs union', 'EU association agreements with Israel, Egypt and Morocco', 'EU stabilisation agreements with Albania, North Macedonia and Serbia'],
 'CH': ['EU bilateral agreements', 'EFTA network (about 40 partners)', 'China FTA', 'Japan FTA', 'UK trade agreement', 'India (EFTA TEPA)'],
 'NO': ['EFTA network', 'EEA with the EU', 'UK FTA'], 'IS': ['EFTA network', 'EEA with the EU', 'China FTA'], 'LI': ['EFTA network', 'EEA with the EU', 'Customs union with Switzerland'],
 'UK': ['EU Trade and Cooperation Agreement', 'CPTPP', 'Japan CEPA', 'Australia FTA', 'New Zealand FTA', 'Switzerland trade agreement', 'Korea FTA'],
 'US': ['USMCA', 'Korea (KORUS)', 'Australia FTA', 'Singapore FTA', 'Israel FTA', 'Morocco FTA', 'Colombia TPA'],
 'CA': ['USMCA', 'CETA with the EU', 'CPTPP', 'Korea FTA', 'UK continuity agreement'], 'MX': ['USMCA', 'EU Global Agreement', 'CPTPP', 'Pacific Alliance', 'Japan EPA'],
 'JP': ['EU EPA', 'UK CEPA', 'CPTPP', 'RCEP', 'Australia EPA', 'Switzerland FTA', 'Mexico EPA'], 'KR': ['EU FTA', 'US (KORUS)', 'China FTA', 'UK FTA', 'RCEP', 'Canada FTA'],
 'AU': ['US FTA', 'China (ChAFTA)', 'Japan EPA', 'UK FTA', 'New Zealand CER', 'India ECTA', 'CPTPP', 'RCEP'], 'NZ': ['Australia CER', 'China FTA', 'EU FTA', 'UK FTA', 'CPTPP', 'RCEP'],
 'SG': ['EU FTA', 'US FTA', 'China FTA', 'CPTPP', 'RCEP', 'ASEAN'], 'VN': ['EU FTA', 'CPTPP', 'RCEP', 'ASEAN'], 'CN': ['RCEP', 'ASEAN–China FTA', 'Korea FTA', 'Australia (ChAFTA)', 'New Zealand FTA', 'Switzerland FTA', 'Singapore FTA'],
 'IN': ['UAE CEPA', 'Australia ECTA', 'EFTA TEPA', 'ASEAN–India FTA', 'Japan CEPA', 'Korea CEPA'], 'AE': ['India CEPA', 'GCC customs union'],
 'IL': ['EU association agreement', 'US FTA', 'UK continuity agreement'], 'TR': ['EU customs union', 'UK FTA'], 'MA': ['EU association agreement', 'US FTA'],
 'EG': ['EU association agreement', 'AfCFTA'], 'ZA': ['EU–Southern Africa EPA', 'SACU', 'AfCFTA'], 'CO': ['US TPA', 'EU FTA', 'Pacific Alliance'],
 'AR': ['Mercosur'], 'BR': ['Mercosur'], 'AL': ['EU stabilisation agreement'], 'MK': ['EU stabilisation agreement'], 'RS': ['EU stabilisation agreement'],
 'TW': [], 'HK': ['RCEP application pending; Hong Kong is a free port with no tariffs'], 'SA': ['GCC customs union'],
 'MY': ['CPTPP', 'RCEP', 'ASEAN'], 'TH': ['RCEP', 'ASEAN'], 'ID': ['RCEP', 'ASEAN'], 'PH': ['RCEP', 'ASEAN'], 'RU': ['Eurasian Economic Union'],
}

# 2.15.30: currency and exchange-rate regime (IMF de facto arrangements, simplified; June 2026)
EURO = 'AT BE BG CY DE EE EL ES FI FR HR IE IT LT LU LV MT NL PT SI SK'.split()
CUR = {'AE': ('AED', 'UAE dirham', 'Pegged to the US dollar'), 'AL': ('ALL', 'Albanian lek', 'Floating'), 'AR': ('ARS', 'Argentine peso', 'Managed within a band'),
 'AU': ('AUD', 'Australian dollar', 'Floating'), 'BR': ('BRL', 'Brazilian real', 'Floating'), 'CA': ('CAD', 'Canadian dollar', 'Floating'), 'CH': ('CHF', 'Swiss franc', 'Floating'),
 'LI': ('CHF', 'Swiss franc', 'Uses the Swiss franc'), 'CN': ('CNY', 'Chinese yuan', 'Managed float around a daily fixing'), 'CO': ('COP', 'Colombian peso', 'Floating'),
 'CZ': ('CZK', 'Czech koruna', 'Floating'), 'DK': ('DKK', 'Danish krone', 'Pegged to the euro (ERM II)'), 'EG': ('EGP', 'Egyptian pound', 'Floating since 2024'),
 'HK': ('HKD', 'Hong Kong dollar', 'Linked to the US dollar (7.75 to 7.85)'), 'HU': ('HUF', 'Hungarian forint', 'Floating'), 'ID': ('IDR', 'Indonesian rupiah', 'Managed float'),
 'IL': ('ILS', 'Israeli shekel', 'Floating'), 'IN': ('INR', 'Indian rupee', 'Managed float'), 'IS': ('ISK', 'Icelandic krona', 'Floating'), 'JP': ('JPY', 'Japanese yen', 'Floating'),
 'KR': ('KRW', 'South Korean won', 'Floating'), 'MA': ('MAD', 'Moroccan dirham', 'Pegged to a euro and dollar basket'), 'MK': ('MKD', 'Macedonian denar', 'Pegged to the euro in practice'),
 'MX': ('MXN', 'Mexican peso', 'Floating'), 'MY': ('MYR', 'Malaysian ringgit', 'Managed float'), 'NO': ('NOK', 'Norwegian krone', 'Floating'), 'NZ': ('NZD', 'New Zealand dollar', 'Floating'),
 'PH': ('PHP', 'Philippine peso', 'Floating'), 'PL': ('PLN', 'Polish zloty', 'Floating'), 'RO': ('RON', 'Romanian leu', 'Managed float'), 'RS': ('RSD', 'Serbian dinar', 'Managed float'),
 'RU': ('RUB', 'Russian rouble', 'Floating, with capital controls'), 'SA': ('SAR', 'Saudi riyal', 'Pegged to the US dollar'), 'SE': ('SEK', 'Swedish krona', 'Floating'),
 'SG': ('SGD', 'Singapore dollar', 'Managed against a basket of currencies'), 'TH': ('THB', 'Thai baht', 'Managed float'), 'TR': ('TRY', 'Turkish lira', 'Floating, heavily managed'),
 'TW': ('TWD', 'New Taiwan dollar', 'Managed float'), 'UK': ('GBP', 'British pound', 'Floating'), 'US': ('USD', 'US dollar', 'Floating'), 'VN': ('VND', 'Vietnamese dong', 'Managed within a band'),
 'ZA': ('ZAR', 'South African rand', 'Floating')}
for cc in EURO: CUR[cc] = ('EUR', 'Euro', 'Euro area member: interest rates set by the ECB')
# who decides what, by layer; the EU layer applies to members (and to EEA/EFTA states for single-market rules)
LAYERS = {
 'eu': 'Trade with the world, customs, competition and state aid, product and food rules, data protection, agriculture and fisheries; most business regulation starts here.',
 'ecb': 'Short-term interest rates and money supply for the whole euro area. Long-term borrowing costs are set by markets country by country: the 10-year yield below, and its gap to Germany, show what investors charge this state.',
 'eea': 'Single-market rules for goods, services, capital and people are taken over from the EU without a vote on them.',
 'national': {1: 'Almost everything: taxes, schools, health, police, planning rules and most public money.', 2: 'Taxes, law, health and most spending; local councils run services within national rules.',
              3: 'Law, most taxes, defence and foreign policy; regions share health, schools and planning.', 4: 'Defence, foreign policy, currency and the main federal taxes; much else is shared with the states.'},
 'regional': {3: 'Regional governments run health care, schools or planning and in places set part of the income tax.', 4: 'States, cantons or Länder have their own constitutions, parliaments, courts or taxes: schools, police, health and planning sit mostly here.'},
 'local': {1: 'Councils run local services with little own money; most decisions come from the capital.', 2: 'Municipalities run schools, care, planning permits and local roads, often with their own share of tax.',
           3: 'Municipalities run local services and planning within regional rules.', 4: 'Municipalities run local services; in some federations (Switzerland above all) they also set a large part of the income tax.'},
}

# r37: the countries added on 13 Dec 2026 (memberships and agreements as of 2026, from each body's official member list)
QID.update(UY='Q77', CL='Q298', PE='Q419', EC='Q736', CR='Q800', PA='Q804', DO='Q786', QA='Q846', KW='Q817', OM='Q842', BH='Q398', JO='Q810',
           KZ='Q232', UZ='Q265', GE='Q230', AM='Q399', ET='Q115', KE='Q114', NG='Q1033', GH='Q117', CI='Q1008', IR='Q794', BD='Q902', PK='Q843',
           ME='Q236', BA='Q225')
S[4] += ' ET NG PK BA'; S[3] += ' KE'; S[2] += ' PE'
S[1] += ' UY CL EC CR PA DO QA KW OM BH JO KZ UZ GE AM GH CI IR BD ME'
NOTE.update({'BA': 'Two entities (the Federation and Republika Srpska) plus Brčko District run most policy; the state level is thin.',
             'NG': '36 states with own governors and assemblies; oil revenue is shared from the federal level.',
             'ET': 'Ethnically based regional states with wide powers on paper; the federal government dominates in practice.',
             'PK': 'Four provinces run health, education and most services since the 18th amendment (2010).',
             'KE': '47 elected county governments run health, roads and local services since 2013.'})
ORGS.update({'ECOWAS': ('ECOWAS', 'market', 'ECOWAS citizens can live and work in other member states.', 'West African free trade area with a common external tariff.', 'ecowas.int'),
             'EAC': ('East African Community', 'market', 'EAC citizens can move and work across member states.', 'Customs union and common market of East Africa.', 'eac.int'),
             'CAN': ('Andean Community', 'trade', 'Andean citizens travel with an ID card and can work across members.', 'Free trade among Bolivia, Colombia, Ecuador and Peru.', 'comunidadandina.org'),
             'CAFTA': ('CAFTA-DR', 'trade', '', 'Free trade with the United States and Central America.', 'ustr.gov'),
             'CEFTA': ('CEFTA', 'trade', '', 'Free trade among the Western Balkan states and Moldova.', 'cefta.int')})
for o, add_ in {'BRICS': 'ET IR', 'OECD': 'CL CR', 'MERCOSUR': 'UY', 'PA': 'CL PE', 'CPTPP': 'CL PE', 'APEC': 'CL PE', 'GCC': 'BH KW OM QA',
               'EAEU': 'AM KZ', 'SCO': 'IR KZ PK UZ', 'CW': 'BD GH KE NG PK', 'AFCFTA': 'CI ET GH KE NG', 'EUC': 'BA GE ME', 'NATO': 'ME',
               'ECOWAS': 'CI GH NG', 'EAC': 'KE', 'CAN': 'CO EC PE', 'CAFTA': 'CR DO US', 'CEFTA': 'AL BA ME MK RS'}.items():
    M[o] = sorted(set(M.get(o, [])) | set(add_.split()))
FTA.update({'UY': ['Mercosur', 'Mexico FTA', 'Chile FTA'], 'CL': ['EU Advanced Framework Agreement', 'US FTA', 'China FTA', 'CPTPP', 'Pacific Alliance', 'Japan EPA', 'Korea FTA', 'UK association agreement'],
            'PE': ['US TPA', 'EU FTA', 'China FTA', 'CPTPP', 'Pacific Alliance', 'Andean Community'], 'EC': ['EU FTA', 'Andean Community', 'China FTA'],
            'CR': ['CAFTA-DR', 'EU–Central America Association Agreement', 'China FTA'], 'PA': ['US TPA', 'EU–Central America Association Agreement'],
            'DO': ['CAFTA-DR', 'EU–CARIFORUM EPA'], 'QA': ['GCC customs union'], 'KW': ['GCC customs union'], 'OM': ['GCC customs union', 'US FTA'],
            'BH': ['GCC customs union', 'US FTA'], 'JO': ['US FTA', 'EU association agreement'], 'KZ': ['Eurasian Economic Union'], 'UZ': ['CIS free trade area'],
            'GE': ['EU Association Agreement (DCFTA)', 'China FTA', 'EFTA FTA', 'UK strategic partnership agreement'], 'AM': ['Eurasian Economic Union', 'EU CEPA'],
            'ET': ['AfCFTA'], 'KE': ['East African Community', 'AfCFTA', 'EU–Kenya EPA', 'UK–Kenya EPA'], 'NG': ['ECOWAS', 'AfCFTA'],
            'GH': ['ECOWAS', 'AfCFTA', 'EU interim EPA', 'UK–Ghana trade partnership'], 'CI': ['ECOWAS', 'WAEMU', 'AfCFTA', 'EU interim EPA'],
            'IR': ['Eurasian Economic Union FTA'], 'BD': [], 'PK': ['China FTA'], 'ME': ['EU stabilisation agreement', 'CEFTA'], 'BA': ['EU stabilisation agreement', 'CEFTA']})
CUR.update({'UY': ('UYU', 'Uruguayan peso', 'Floating'), 'CL': ('CLP', 'Chilean peso', 'Floating'), 'PE': ('PEN', 'Peruvian sol', 'Managed float'),
            'EC': ('USD', 'US dollar', 'Dollarised: uses the US dollar'), 'CR': ('CRC', 'Costa Rican colón', 'Managed float'), 'PA': ('USD', 'US dollar', 'Uses the US dollar (balboa at par)'),
            'DO': ('DOP', 'Dominican peso', 'Managed float'), 'QA': ('QAR', 'Qatari riyal', 'Pegged to the US dollar'), 'KW': ('KWD', 'Kuwaiti dinar', 'Pegged to a basket of currencies'),
            'OM': ('OMR', 'Omani rial', 'Pegged to the US dollar'), 'BH': ('BHD', 'Bahraini dinar', 'Pegged to the US dollar'), 'JO': ('JOD', 'Jordanian dinar', 'Pegged to the US dollar'),
            'KZ': ('KZT', 'Kazakh tenge', 'Floating'), 'UZ': ('UZS', 'Uzbek som', 'Managed float'), 'GE': ('GEL', 'Georgian lari', 'Floating'), 'AM': ('AMD', 'Armenian dram', 'Floating'),
            'ET': ('ETB', 'Ethiopian birr', 'Floating since 2024'), 'KE': ('KES', 'Kenyan shilling', 'Floating'), 'NG': ('NGN', 'Nigerian naira', 'Floating since 2023'),
            'GH': ('GHS', 'Ghanaian cedi', 'Floating'), 'CI': ('XOF', 'West African CFA franc', 'Pegged to the euro'), 'IR': ('IRR', 'Iranian rial', 'Several official rates, heavily managed'),
            'BD': ('BDT', 'Bangladeshi taka', 'Crawling peg'), 'PK': ('PKR', 'Pakistani rupee', 'Managed float'), 'ME': ('EUR', 'Euro', 'Uses the euro without being a euro area member'),
            'BA': ('BAM', 'Convertible mark', 'Currency board, pegged to the euro')})
countries = {}
for cc, q in QID.items():
    lvl = next(k for k, v in S.items() if cc in v.split())
    orgs = [o for o in ORGS if cc in M.get(o, [])]
    if 'EU' in orgs: orgs = [o for o in orgs if o != 'EEA']
    countries[cc] = {'qid': q, 'iso2': ISO2.get(cc, cc), 'structure': lvl, 'note': NOTE.get(cc, ''), 'orgs': orgs, 'fta': FTA.get('EU', []) if 'EU' in orgs else FTA.get(cc, []), 'cur': CUR.get(cc)}
out = {'as_of': '2026-06', 'layers': LAYERS, 'structure_levels': {'1': 'Centralised', '2': 'Decentralised', '3': 'Regionalised', '4': 'Federal'},
       'orgs': {k: {'name': v[0], 'group': v[1], 'res': v[2], 'biz': v[3], 'src': v[4]} for k, v in ORGS.items()}, 'countries': countries,
       'note': 'Memberships, trade agreements and state structure: public treaty and member lists, compiled June 2026. Who governs, parties and seats: Wikidata (CC0), live.'}
json.dump(out, open(os.path.join(ROOT, 'data', 'politics.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('politics.json', len(countries), 'countries', os.path.getsize(os.path.join(ROOT, 'data', 'politics.json')), 'bytes')
