#!/usr/bin/env python3
"""r38 business profiles (owner 13 Dec 2026: "add a profile for a fast food chain restaurant and a shop, if it makes sense.
think of more b2b profiles we can now correctly assess. same with retail profiles. allow for bespoke b2b profile generator";
"there needs to be an assessment of crowding and local competition for all these"; "keep only profiles that are well covered by
what we do"; "it must be working globally or we leave it"; "my idea is we focus on businesses and industries with frequent
standort decision making challenges. and we help where the engine fits"). Offered, because firms choose these sites often and
the engine's measures fit them: luxury high-street location (selective, see REVIVE), retail park or big-box store (growth
weighted, owner's wish; between countries growth is the country's growth momentum), labour-intensive manufacturing next to the
capital-intensive one (the former manufacturing profile). Not offered: fast food, café, business hotel, wholesale (logistics
covers it). Growth per place is published in 29 of 89 countries; local competition (build_competition.py) exists everywhere.
The bespoke generator keeps a shop or restaurant base: the visitor sees which needs are measured where."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = lambda k, op, v, label, unit='': {'k': k, 'op': op, 'v': v, 'label': label, 'unit': unit}
UNKNOWN_UNIT = M('none', '>=', 0, 'a vacant unit, its rent and footfall on that street (no open data per place)')
UNKNOWN_TRAFFIC = M('none', '>=', 0, 'traffic counts on the road in front of the site (no open data per place)')

RETAIL_FOCUS = {'common_population_scale': 3, 'geo_catchment_30km': 2, 'workplaces_per_1000_residents': 1}   # outlet counts count as competition (compete), not as pull
TRADE_FOCUS = {'geo_catchment_30km': 3, 'jobs_per_1000_residents': 2, 'workplaces_per_1000_residents': 2, 'n_gdp_pps_region': 1}
OFFICE_FOCUS = {'geo_catchment_30km': 2, 'tertiary_jobs_share': 1, 'n_gdp_pps_region': 2, 'workplaces_per_1000_residents': 1}
INDUSTRIAL_FOCUS = {'geo_catchment_30km': 3, 'working_age_share_pct': 1, 'at_working_age_share': 1, 'jobs_per_1000_residents': 1, 'workplaces_per_1000_residents': 2, 'n_gdp_pps_region': 1, 'n_unemployment_region': 1}

NEW = {
    # owner: "retail park is also interesting but growth weighted"
    'biz_bigbox': dict(name='Retail park or big-box store', icon='🏬', gics='Consumer Discretionary (home improvement, furniture, electronics)',
        desc='A DIY, furniture or electronics store in a retail park: a growing region with young families, a large home market, few rival centres, a motorway exit and a big site outside the crowded core.',
        intro='Growth first, then the home market, competition and a motorway site.',
        weights={'demographics': 25, 'family': 10, 'domreach': 15, 'compete': 15, 'crowd': 10, 'safety': 10, 'focus': 10, 'freight': 5},
        must=[M('mway_km', '<=', 10, 'a motorway within 10 km', 'km'), M('catch30', '>=', 150000, 'at least 150,000 people within 30 km', 'people'), M('dens', '<=', 2500, 'not in a dense city core (at most 2,500 residents per km²)', 'residents/km²'), UNKNOWN_UNIT],
        minPop=5000, focus=RETAIL_FOCUS, anchors=['city'],
        needs=[['A growing region (online shopping takes share where markets stand still)', ['demographics']], ['Young families furnishing homes', ['family']], ['A large home market', ['domreach']], ['Few rival centres nearby', ['compete']], ['Space outside crowded cores', ['crowd']], ['Safe surroundings', ['safety']], ['A motorway exit', ['freight']]]),
    # owner: "also differentiate labour and capital intensive manufacturing"
    'biz_mfg_labour': dict(name='Labour-intensive manufacturing', icon='🧵', gics='Industrials and Consumer goods (assembly, apparel, food, furniture)',
        desc='Assembly, apparel, food, furniture or electronics assembly: a large, growing working-age population within 30 km, labour and land at fair cost, a motorway and markets within a day by truck.',
        intro='A large workforce at fair cost first, then freight access, growth and land.',
        # r42 (owner: "watchmaking in switzerland is in the valle de jou and le locle ... why is this not in the lead"): the share of
        # jobs already in industry is the strongest evidence that skilled hands are there; a smaller catchment is enough for them
        weights={'industryjobs': 45, 'focus': 10, 'freight': 5, 'affordability': 30, 'demographics': 5, 'safety': 5},
        must=[M('catch30', '>=', 25000, 'at least 25,000 people within 30 km', 'people'), M('mway_km', '<=', 30, 'a motorway within 30 km', 'km'), M('dens', '<=', 2500, 'not in a dense city core (at most 2,500 residents per km²)', 'residents/km²'), M('none', '>=', 0, 'available industrial plots and permits (no open data per place)')],
        minPop=3000, focus=INDUSTRIAL_FOCUS, anchors=['port', 'city'],
        needs=[['An industrial workforce already at work here', ['industryjobs']], ['A large workforce within 30 km at fair cost', ['focus']], ['Freight access: motorway, rail and port', ['freight']], ['Low land and living costs', ['affordability']], ['A growing working-age population', ['demographics']], ['Markets within a day by truck', ['reach300']]]),
}
# the existing manufacturing profile becomes the capital-intensive one (same key, saved links keep working; the industry
# cluster weight that build_clusters.py adds is kept)
CAPITAL = {'name': 'Capital-intensive manufacturing', 'icon': '⚙️',
           'desc': 'Machinery, metals, chemicals, precision or process plants: skilled engineers and a university nearby, large flat sites with freight access, stable surroundings, low flood and heat exposure, and similar plants already in the region.',
           'intro': 'Skills, the industry already there, freight and flat land first; wage levels matter less than for assembly.',
           'weights': {'focus': 20, 'freight': 20, 'flatland': 15, 'campus': 10, 'student_access': 10, 'safety': 10, 'climaterisk': 5},
           'needs': [['Skilled engineers and a university nearby', ['campus', 'student_access']], ['Manufacturers already there', ['cluster']], ['Freight access: motorway, rail and port', ['freight']], ['Large flat sites with low flood and heat exposure', ['flatland', 'climaterisk']], ['A skilled workforce', ['focus']], ['Stable, safe surroundings', ['safety']]]}
# the two small-business profiles that fit the new retail group come back (dormant since 24 Oct 2026)
# owner: "high street location makes sense and you can be very selective. i think people are more curious about this than the
# other profiles" ... "but more like gucci and luxury retail". A luxury flagship or boutique street: only major, affluent cities
# with an international clientele qualify, judged on measures that exist for every place in every country: people within 10 km,
# the hub airport (visitors), a wealth-management centre within commuting distance (build_reach.py), regional prosperity, city
# life and safety. Mass-market growth and local competition do not decide luxury (brands cluster on the same few streets).
# The key stays biz_shop so saved links keep working.
LUX_FOCUS = {'n_gdp_pps_region': 3, 'geo_catchment_30km': 2, 'tertiary_jobs_share': 1, 'workplaces_per_1000_residents': 1}
# r42 (owner 19 Dec 2026: "i really really cannot take any risks"): the prime-street survey was a commercial publication
# whose terms do not allow republication, so it is no longer used. Until the yearly intake brings OpenStreetMap's stores of the
# leading luxury houses (ODbL, credited), the profile is judged by the measures that exist everywhere: a metropolitan market,
# prosperity, international visitors, a wealth centre and safe streets. It names cities, not streets.
REVIVE = {'biz_shop': {'name': 'Luxury high-street location', 'must_add': [UNKNOWN_UNIT],
                        'desc': 'A luxury flagship or boutique in a big, prosperous city with international visitors, a wealth centre within reach and safe streets.',
                        'intro': 'Only metropolitan markets of at least 1.5 million people within 30 km qualify. Then the city, prosperity, visitors, wealth and safety; where stores of the leading luxury houses are mapped, they count too.',
                        'must': [M('catch30', '>=', 1500000, 'a metropolitan market of at least 1.5 million people within 30 km', 'people'), UNKNOWN_UNIT], 'minPop': 0,
                        'weights': {'city': 25, 'focus': 20, 'mobility': 20, 'safety': 15, 'finhub': 20}, 'focus': LUX_FOCUS,
                        'needs': [['A big city centre', ['city']], ['A prosperous city and country', ['focus']], ['International visitors through a hub airport', ['mobility']], ['Safe streets', ['safety']], ['A business and financial centre', ['finhub']]]}}

# bespoke generator: three hidden bases, one per kind of site. They are never listed or counted; the business editor lets a
# visitor weight every need of that kind and pick their own must-haves from MUST_OPTIONS (26-business-priority.js validates).
MUST_OPTIONS = [
    {'k': 'mway_km', 'op': '<=', 'label': 'a motorway within {v} km', 'unit': 'km', 'min': 1, 'max': 100, 'def': 15},
    {'k': 'rail_km', 'op': '<=', 'label': 'a railway within {v} km', 'unit': 'km', 'min': 1, 'max': 100, 'def': 10},
    {'k': 'airport_km', 'op': '<=', 'label': 'a hub airport within {v} km', 'unit': 'km', 'min': 5, 'max': 300, 'def': 60},
    {'k': 'city_km', 'op': '<=', 'label': 'a city of 100,000+ within {v} km', 'unit': 'km', 'min': 1, 'max': 150, 'def': 40},
    {'k': 'campus_km', 'op': '<=', 'label': 'a university town within {v} km', 'unit': 'km', 'min': 1, 'max': 150, 'def': 30},
    {'k': 'anyport_km', 'op': '<=', 'label': 'a sea or inland port within {v} km', 'unit': 'km', 'min': 1, 'max': 300, 'def': 50},
    {'k': 'catch30', 'op': '>=', 'label': 'at least {v} people within 30 km', 'unit': 'people', 'min': 1000, 'max': 5000000, 'def': 100000},
    {'k': 'pop', 'op': '>=', 'label': 'a town of {v} residents or more', 'unit': 'residents', 'min': 500, 'max': 2000000, 'def': 10000},
    {'k': 'dens', 'op': '<=', 'label': 'at most {v} residents per km² (outside dense cores)', 'unit': 'residents/km²', 'min': 50, 'max': 20000, 'def': 2500},
]
BESPOKE = {
    'biz_bespoke_office': dict(name='Bespoke office or service site', kind='office', focus=OFFICE_FOCUS,
        weights={'focus': 20, 'mobility': 15, 'student_access': 10, 'campus': 5, 'city': 10, 'lifestyle': 10, 'reach': 5, 'safety': 10, 'affordability': 10, 'climaterisk': 5}),
    'biz_bespoke_industrial': dict(name='Bespoke production or logistics site', kind='industrial', focus=INDUSTRIAL_FOCUS,
        weights={'focus': 20, 'freight': 20, 'crowd': 5, 'flatland': 10, 'domreach': 10, 'reach300': 5, 'chempark': 5, 'portaccess': 5, 'climaterisk': 5, 'student_access': 5, 'safety': 5, 'affordability': 10}),
    'biz_bespoke_retail': dict(name='Bespoke shop or restaurant site', kind='retail', focus=RETAIL_FOCUS,
        weights={'focus': 15, 'foundation': 15, 'city': 10, 'compete': 15, 'crowd': 5, 'demographics': 10, 'family': 5, 'lifestyle': 5, 'mobility': 10, 'safety': 5, 'affordability': 5}),
}
TONE = '#0F7C7A'


def main():
    p = os.path.join(ROOT, 'data', 'meta.json'); meta = json.load(open(p)); cfg = meta['config']
    for k, d in NEW.items():
        cfg['profiles'][k] = {'name': d['name'], 'desc': d['desc'], 'intro': d['intro'], 'weights': d['weights'], 'strict': {}, 'must': d['must'],
                              'unknownMust': 'flag', 'minPop': d['minPop'], 'business': True, 'gics': d['gics'], 'focus': d['focus'], 'needs': d['needs']}
        cfg['icons'][k] = d['icon']; cfg['tones'][k] = TONE; cfg['anchorKinds'][k] = d['anchors']
    for k, d in REVIVE.items():
        pr = cfg['profiles'][k]; pr['name'] = d['name']
        if 'weights' in d: pr['weights'] = d['weights']; pr['needs'] = d['needs']; pr['focus'] = d['focus']
        for f in ('desc', 'intro', 'must', 'minPop', 'unknownMust'):
            if f in d: pr[f] = d[f]
        for m in d['must_add']:
            if not any(x['k'] == m['k'] and x['label'] == m['label'] for x in pr['must']): pr['must'].append(m)
        cfg['anchorKinds'][k] = ['city']
    for k, d in BESPOKE.items():
        cfg['profiles'][k] = {'name': d['name'], 'desc': 'A site profile you build yourself: you weight every need of this kind of site and choose your own must-haves.',
                              'intro': 'Your own weights and must-haves.', 'weights': d['weights'], 'strict': {}, 'must': [], 'unknownMust': 'flag', 'minPop': 1000,
                              'business': True, 'bespoke': d['kind'], 'gics': '', 'focus': d['focus'], 'mustOptions': MUST_OPTIONS,
                              'needs': [['Your weighted needs', list(d['weights'])]]}
        cfg['icons'][k] = '🎚️'; cfg['tones'][k] = TONE; cfg['anchorKinds'][k] = ['city', 'air']
    dormant = [k for k in cfg['bizDormant'] if k not in REVIVE]
    for k in BESPOKE:
        if k not in dormant: dormant.append(k)
    cfg['bizDormant'] = dormant
    order = [k for k in cfg['bizOrder'] if k not in NEW and k not in REVIVE and k != 'biz_wholesale']
    i = order.index('biz_logistics') + 1 if 'biz_logistics' in order else len(order)
    j = order.index('biz_manufacturing') + 1 if 'biz_manufacturing' in order else 0
    order = order[:j] + ['biz_mfg_labour'] + order[j:] + ['biz_shop', 'biz_bigbox']
    cfg['bizOrder'] = order
    groups = [[g, [k for k in L if k not in NEW and k not in REVIVE and k != 'biz_wholesale']] for g, L in cfg['bizGroups'] if g not in ('Retail and hospitality', 'Retail and restaurants', 'Retail', 'Luxury retail')]
    for g in groups:
        if g[0] == 'Logistics and trade': g[0] = 'Logistics'
        if 'biz_manufacturing' in g[1]: g[1].insert(g[1].index('biz_manufacturing') + 1, 'biz_mfg_labour')
    groups.append(['Retail', ['biz_shop', 'biz_bigbox']])
    mp = cfg['profiles']['biz_manufacturing']; cl = mp['weights'].get('cluster')
    mp.update({k: CAPITAL[k] for k in ('name', 'desc', 'intro', 'needs')}); mp['weights'] = dict(CAPITAL['weights'], **({'cluster': cl} if cl else {})); cfg['icons']['biz_manufacturing'] = CAPITAL['icon']
    cfg['bizGroups'] = groups
    assert sorted(k for _, L in groups for k in L) == sorted(order), 'every offered business profile sits in one group'
    assert not set(order) & set(dormant)
    # the clinic's need was labelled "an older population" but the demographics category measures population growth
    cl = cfg['profiles'].get('biz_clinic')
    if cl:
        cl['needs'] = [[('A growing population' if n[0] == 'An older population' else n[0])] + n[1:] for n in cl.get('needs', [])]
    meta['categoryLabels']['compete'] = 'Local competition (estimate: pull of bigger centres and rival centres nearby; outlet counts where published; 100 = little)'
    meta['categoryLabels']['prime'] = "Prime shopping street (Cushman & Wakefield 2025 prime rent on a log scale, 100 = the world's most expensive street)"
    meta['categoryLabels']['crowd'] = 'Crowding (residents per km² within 10 km; 100 = least crowded)'
    json.dump(meta, open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
    # Evidence Lab contracts (data/evidence/profiles.json): what would validate each new profile, stated before any test
    pe = os.path.join(ROOT, 'data', 'evidence', 'profiles.json'); ev = json.load(open(pe)); EV = ev['profiles']; tpl = EV.get('biz_shop', {})
    REQ = {'biz_bespoke_office': ('Chosen by the visitor: the evidence that matters depends on the needs they weight.', ['visitor_defined']),
           'biz_bespoke_industrial': ('Chosen by the visitor: the evidence that matters depends on the needs they weight.', ['visitor_defined']),
           'biz_bespoke_retail': ('Chosen by the visitor: the evidence that matters depends on the needs they weight.', ['visitor_defined']),
           'biz_bigbox': ('Retail-park openings, sales density and catchment overlap with existing parks, not motorway distance alone.', ['retail_zoning', 'plot_size', 'catchment_overlap']),
           'biz_mfg_labour': ('Plant openings in assembly, apparel and food by place, local wage levels and labour turnover, not population size alone.', ['labour_availability', 'industrial_zoning', 'power_and_water'])}
    for k, (req, gates) in REQ.items():
        pr = cfg['profiles'][k]; e = {kk: vv for kk, vv in tpl.items() if kk not in ('US_example_top3', 'categories_absent_in_all_eligible_rows_by_country_count', 'countries_executed', 'countries_with_eligible_rows')}
        e.update({'id': k, 'name': pr['name'], 'business': True, 'status': 'active', 'current_weights': pr['weights'], 'required_evidence': req, 'critical_gates': gates,
                  'weight_status': 'expert-designed prior, not empirically fitted or approved', 'production_state': 'fixed-weight-screening; not empirically calibrated',
                  'empirical_validation_status': 'not yet independently calibrated'})
        EV[k] = e
    for k in [k for k in EV if k in ('biz_grocery', 'biz_bizhotel', 'biz_fastfood', 'biz_wholesale')]: EV.pop(k)
    if 'biz_manufacturing' in EV: EV['biz_manufacturing'].update({'name': CAPITAL['name'], 'current_weights': cfg['profiles']['biz_manufacturing']['weights']})
    if 'biz_shop' in EV:
        EV['biz_shop'].update({'name': cfg['profiles']['biz_shop']['name'], 'status': 'active', 'current_weights': cfg['profiles']['biz_shop']['weights'],
                               'required_evidence': 'Luxury store openings and closures by city, prime-street rents and international visitor spending, not city size alone.', 'critical_gates': ['prime_unit', 'brand_adjacency', 'lease_terms']})
    json.dump(ev, open(pe, 'w'), separators=(',', ':'), ensure_ascii=False)
    # owner-requested weight changes to existing profiles, recorded for tests/evidence_delivery.test.cjs (the guard that keeps
    # every other profile at the owner baseline)
    json.dump({'note': 'r38, owner 13 Dec 2026: "also differentiate labour and capital intensive manufacturing" (biz_manufacturing becomes capital-intensive); "high street location ... more like gucci and luxury retail" (biz_shop becomes the luxury high-street location).',
               'profiles': {k: cfg['profiles'][k]['weights'] for k in ('biz_manufacturing', 'biz_shop')}, 'added_contracts': sorted(REQ)},
              open(os.path.join(ROOT, 'build', 'r38_profile_changes.json'), 'w'), indent=1, ensure_ascii=False)
    print('r38 business profiles:', len(order), 'offered,', len(dormant), 'dormant or bespoke')


if __name__ == '__main__':
    main()
