import type { Asset } from './types.ts'

const ask = (...q: string[]) => `\n\n## Open questions\n\n${q.map((x) => `- ${x}`).join('\n')}`
/** A spot on an orbit around the star, which sits at 0,0. Degrees run clockwise from the right. */
const orbit = (r: number, deg: number) => ({ x: Math.round(r * Math.cos((deg * Math.PI) / 180)), y: Math.round(r * Math.sin((deg * Math.PI) / 180)) })

export const space: Asset[] = [
  {
    id: 'yellow-star', category: 'Stars and systems',
    node: {
      type: 'star', name: 'Yellow star', art: { kind: 'star', variant: 'yellow', seed: 3001 }, tags: ['stable'],
      summary: 'A calm, middle-aged sun of the kind that raises farmers. It is steady enough that people build things to last, and then have to live with them.',
      fields: { class: 'G', age: 'Five billion years, with about as many to go', hazards: 'A strong flare once a century or so' },
      doc: `Stars like this one are common on charts and rare in deeds. Stability makes the land around them valuable, so the good yellow suns were claimed early, by people who could afford to go first. Their descendants still hold the title.

The danger is complacency. A flare every hundred years falls just outside living memory. Each time, the shutters have rusted and the drill has become a children's festival with paper lanterns, and nobody can say what the lanterns were originally for.` + ask('When was the last flare, and who remembers it?', 'Who got here first, and what do latecomers pay them?'),
    },
  },
  {
    id: 'red-dwarf', category: 'Stars and systems',
    node: {
      type: 'star', name: 'Red dwarf', art: { kind: 'star', variant: 'red', seed: 3002 }, tags: ['old', 'dim'],
      summary: 'Small, dim, and due to outlive every other star in the sky. Patient people settle here, along with those who need to hide.',
      fields: { class: 'M', age: 'Eleven billion years, barely started', hazards: 'Sudden flares; habitable worlds must huddle close and take the full force' },
      doc: `Light here is the colour of a banked fire. Plants grow black to catch it. Visitors find the noon gloomy and the locals find everyone else's noon indecent.

Long-term institutions like a red dwarf. Archives, monasteries and at least one bank have moved to such stars on the grounds that the lease will never be ended by nature. They think in millennia and are infuriating to do business with.` + ask('Which institution here is planning furthest ahead, and for what?', 'Who came to hide, and from whom?', 'How do people live through a flare?'),
    },
  },
  {
    id: 'blue-giant', category: 'Stars and systems',
    node: {
      type: 'star', name: 'Blue giant', art: { kind: 'star', variant: 'blue', seed: 3003 }, tags: ['short-lived', 'energy'],
      summary: 'Brilliant, violent and nearly finished. It pours out enough energy to run an empire and will explode within a few thousand years.',
      fields: { class: 'O', age: 'Four million years, close to the end', hazards: 'Hard radiation, fierce stellar wind, eventual supernova' },
      doc: `No planets worth the name have had time to form, so everything here was brought. Collector swarms drink the light and sell it on. Crews work behind metres of shielding, rotate out after eighteen months, and are advised to have their children first.

Everyone knows how it ends. Insurance is written on a sliding scale. The official estimate is three thousand years, and the official estimate has been revised twice, downwards, by people who then sold their shares.` + ask('How long does it really have?', 'Who lives in the path of the blast, and have they been told?'),
    },
  },
  {
    id: 'white-dwarf', category: 'Stars and systems',
    node: {
      type: 'star', name: 'White dwarf', art: { kind: 'star', variant: 'white', seed: 3004 }, tags: ['dead', 'afterlife'],
      summary: 'The hot cinder of a dead sun, about the size of a small planet. Whatever once orbited close was swallowed, and whatever orbits now came later.',
      fields: { class: 'White dwarf', age: 'Dead for two billion years, cooling since', hazards: 'Crushing tides close in; very little light far out' },
      doc: `When the star swelled and died it ate its inner worlds. Their ash is still falling onto the surface and shows up in the spectrum: iron, magnesium, calcium, and a few alloys that do not occur in nature.

Mourners come from civilisations with no connection to the place. It suits grief. A small industry of guides, hostels and urn makers has grown up on the one outer moon, and the people who run it are cheerful, practical and tired of poetry.` + ask('Who made the alloys?', 'What do the hostel keepers do with the letters people leave behind?'),
    },
  },
  {
    id: 'neutron-star', category: 'Stars and systems',
    node: {
      type: 'star', name: 'Neutron star', art: { kind: 'star', variant: 'neutron', seed: 3005 }, tags: ['navigation', 'deadly'],
      summary: 'A city-sized star spinning thirty times a second. Every navigator in the region sets their clock by its pulse.',
      fields: { class: 'Neutron, pulsar', age: 'Eleven thousand years since the supernova', hazards: 'Lethal beam, magnetic fields that wipe memory and tear out fillings' },
      doc: `The pulse is regular to one part in a trillion, so it became the shared clock for a hundred systems that agree on little else. Contracts are dated in beats. A treaty organisation keeps a timing post at a safe distance, and its staff are chosen for being dull.

Nine years ago the pulse skipped once. Starquakes can do that. The timing post reported a quake, corrected the tables, and has since turned down eleven requests to see the raw recording.` + ask('What does the raw recording show?', 'Who loses a fortune if the clock is wrong?', 'What was destroyed in the supernova?'),
    },
  },
  {
    id: 'binary-star', category: 'Stars and systems',
    node: {
      type: 'star', name: 'Binary star', art: { kind: 'star', variant: 'binary', seed: 3006 }, tags: ['double'],
      summary: 'Two suns, one gold and one ember, circling each other every eighty days. Every culture that lives under them has decided which one is the good one.',
      fields: { class: 'G and K pair', age: 'Six billion years', hazards: 'Complicated tides, bad seasons when the pair lines up' },
      doc: `Shadows come in twos here, and one is always redder. Painters train for years to get them right. Calendars are a branch of diplomacy, because the seasons follow both suns and refuse to repeat within a lifetime.

The folk story is that they are sisters who quarrelled over an inheritance. In the version told on the inner worlds the gold sister was cheated. On the outer worlds it is the other way about, and it is unwise to laugh.` + ask('What happens in the years when the two line up?', 'Which political quarrel hides behind the story of the sisters?'),
    },
  },
  {
    id: 'home-system', category: 'Stars and systems',
    node: {
      type: 'system', name: 'Settled system', art: { kind: 'system', seed: 3101 }, tags: ['kit', 'orbital map'],
      summary: 'An old, crowded, prosperous system: a farm world, a factory world, a gas giant and the station where they meet to argue.',
      fields: { star: 'Yellow dwarf', control: 'A joint assembly, chaired in turn', population: '7 billion', access: 'Two jump points, both taxed' },
      doc: `The arrangement is simple. [Farm world](world:$farm) feeds [Factory world](world:$factory), which arms and equips both of them, and all the traffic passes through [Exchange station](world:$exchange). Each partner is sure it could manage without the other. A dock strike of nine days once showed otherwise, and it is taught in school with two different morals.

Prosperity has made the system a prize. Its assembly has spent a century declining offers of protection.` + ask('Who made the latest offer of protection, and what if it is refused?', 'What did the nine-day strike win?', 'Why does nobody visit the outer ice?'),
      children: [
        { key: 'sun', type: 'star', name: 'Home star', art: { kind: 'star', variant: 'yellow', seed: 3102 }, summary: 'A mild yellow sun, printed on the coins of both worlds.', fields: { class: 'G' }, x: 0, y: 0 },
        { key: 'cinder', type: 'planet', name: 'Inner cinder', art: { kind: 'planet', variant: 'barren', seed: 3103 }, summary: 'Baked rock with solar farms on the day side and a great many retired satellites on the night side.', fields: { climate: 'Molten tin at noon', population: '400 technicians' }, ...orbit(210, 200) },
        { key: 'farm', type: 'planet', name: 'Farm world', art: { kind: 'planet', variant: 'terran', seed: 3104 }, summary: 'Wheat to the horizon, run by families who have not sold an acre in two hundred years.', fields: { climate: 'Mild', government: 'Landowners\' league', exports: 'Grain, opinions about water', population: '900 million' }, ...orbit(370, 320) },
        { key: 'factory', type: 'planet', name: 'Factory world', art: { kind: 'planet', variant: 'city', seed: 3105 }, summary: 'Six billion people and no birds. It makes everything the system uses and eats what it is sent.', fields: { climate: 'Hazy', government: 'Works councils', exports: 'Machines, hulls, music', population: '6 billion' }, ...orbit(480, 95) },
        { key: 'exchange', type: 'station', view: 'token', name: 'Exchange station', art: { kind: 'station', variant: 'ring', seed: 3106, color: '#8fb3c9' }, summary: 'Built exactly halfway between the two worlds after a year of argument about what halfway meant.', fields: { purpose: 'Trade and assembly sessions', owner: 'Both worlds, resentfully', population: '60,000' }, ...orbit(480, 28) },
        { key: 'giant', type: 'planet', name: 'Outer giant', art: { kind: 'planet', variant: 'ringed', seed: 3107 }, summary: 'The fuel source, and the traditional destination for younger sons.', fields: { exports: 'Fuel', population: '30,000' }, ...orbit(690, 190) },
        { key: 'ice', type: 'planet', name: 'Outer ice', art: { kind: 'planet', variant: 'ice', seed: 3108 }, summary: 'Listed as uninhabited. Draws a surprising amount of power.', fields: { population: '0, officially' }, ...orbit(800, 340) },
      ],
      notes: [{ text: 'Which of these worlds would your main character be from, and what would they be teased about elsewhere?', color: 'yellow', x: -640, y: -420 }],
    },
    relations: [
      { from: 'farm', to: 'factory', kind: 'trades', note: 'Grain for machines' },
      { from: 'giant', to: 'exchange', kind: 'route', note: 'Fuel tankers, every nine hours' },
    ],
  },
  {
    id: 'frontier-system', category: 'Stars and systems',
    node: {
      type: 'system', name: 'Frontier system', art: { kind: 'system', seed: 3201 }, tags: ['kit', 'orbital map', 'frontier'],
      summary: 'A dim red star, one dying colony, one booming mine, and a single armed ship that calls itself the law.',
      fields: { star: 'Red dwarf', control: 'Whoever holds the station', population: '85,000', access: 'One jump point, eleven days out from anywhere' },
      doc: `Settlers came for [First landing](world:$colony) and its promise of open soil. The soil grows less each year. Meanwhile [Mining moon](world:$mine) pays four times a farmer's income, and the colony is losing its young people one shuttle at a time.

[Watch post](world:$post) was built to protect the settlers. Its commander is now paid by the mine, through a scholarship fund that has never awarded a scholarship.` + ask('What is the soil missing, and does the mine know?', 'Who would come if the colony sent a distress call?', 'What passes through the jump point at night?'),
      children: [
        { key: 'sun', type: 'star', name: 'Ember star', art: { kind: 'star', variant: 'red', seed: 3202 }, summary: 'Dim and moody. Flares two or three times a year, with twenty minutes of warning.', fields: { class: 'M', hazards: 'Flares' }, x: 0, y: 0 },
        { key: 'colony', type: 'planet', name: 'First landing', art: { kind: 'planet', variant: 'tidal', seed: 3203 }, summary: 'A narrow band of farmland between ice and glare, and the 30,000 people still trying.', fields: { climate: 'Constant dusk, constant wind', government: 'Town meeting', population: '30,000 and falling' }, ...orbit(230, 40) },
        { key: 'rock', type: 'planet', name: 'Scorched rock', art: { kind: 'planet', variant: 'lava', seed: 3204 }, summary: 'Too close to the star to land on. Survey probes sent there stop answering after a week, always a week.', fields: { climate: 'Partly liquid' }, ...orbit(230, 220) },
        { key: 'giant', type: 'planet', name: 'Dark giant', art: { kind: 'planet', variant: 'gas', seed: 3205 }, summary: 'A brown and violet giant that blots out the stars. Smugglers skim it for free fuel.', fields: { exports: 'Fuel, unofficially' }, ...orbit(520, 150) },
        { key: 'mine', type: 'moon', name: 'Mining moon', art: { kind: 'planet', variant: 'moon', seed: 3206 }, summary: 'Hollowed out from the inside and lit like a carnival. Payday is every tenth day and so is the violence.', fields: { climate: 'Dust', gravity: '0.1 g', use: 'Heavy metals' }, ...orbit(560, 118) },
        { key: 'post', type: 'station', view: 'token', name: 'Watch post', art: { kind: 'station', variant: 'hub', seed: 3207, color: '#c58f6a' }, summary: 'One patrol cutter, forty marines, and a commander with an unexplained new boat.', fields: { purpose: 'Protecting settlers', owner: 'The nearest navy', population: '160' }, ...orbit(560, 330) },
        { key: 'belt', type: 'phenomenon', name: 'Broken belt', art: { kind: 'belt', seed: 3208 }, summary: 'Rubble with good hiding places. The cutter patrols it on a published schedule.', fields: { nature: 'Asteroid belt', effect: 'Hides ships' }, ...orbit(760, 20) },
      ],
      notes: [{ text: 'Somebody arrives here in chapter one. Are they running to this place or from another?', color: 'coral', x: -160, y: -420 }],
    },
    relations: [
      { from: 'mine', to: 'post', kind: 'owns', note: 'In every way except on paper' },
      { from: 'colony', to: 'mine', kind: 'rival', note: 'Competing for people' },
    ],
  },
  {
    id: 'ruined-system', category: 'Stars and systems',
    node: {
      type: 'system', name: 'Silent system', art: { kind: 'system', seed: 3301 }, tags: ['kit', 'orbital map', 'mystery'],
      summary: 'Two suns, cities on three worlds, and nobody home. The lights still come on at dusk.',
      fields: { star: 'Binary, gold and red', control: 'Under quarantine by common consent', population: '19 researchers', access: 'The beacon still answers and gives docking instructions' },
      doc: `No bodies, no damage, no evacuation records. On [Empty capital](world:$capital) the tables are laid for a meal. The food was made of something that has not decayed in four hundred years, which is either preservation or a very good copy.

The researchers live on [Arrival station](world:$station), where the machinery greets each of them by name. They have asked it who else is on the passenger list. It says the rest of the party is expected shortly.` + ask('Where did everyone go, and did they choose to?', 'Who is the rest of the party?', 'What do the researchers disagree about?'),
      children: [
        { key: 'suns', type: 'star', name: 'Twin suns', art: { kind: 'star', variant: 'binary', seed: 3302 }, summary: 'A gold sun and a red one. The red one is slightly dimmer each year than it ought to be.', fields: { class: 'G and M pair' }, x: 0, y: 0 },
        { key: 'glass', type: 'planet', name: 'Glass world', art: { kind: 'planet', variant: 'crystal', seed: 3303 }, summary: 'Fused smooth from pole to pole, with one unfused circle eleven metres across.', fields: { climate: 'Still', atmosphere: 'None' }, ...orbit(240, 300) },
        { key: 'capital', type: 'planet', name: 'Empty capital', art: { kind: 'planet', variant: 'city', seed: 3304 }, summary: 'Streets swept nightly by machines. Forty billion beds, all made.', fields: { climate: 'Controlled, perfectly', atmosphere: 'Breathable', population: '0' }, ...orbit(400, 170) },
        { key: 'park', type: 'planet', name: 'Overgrown world', art: { kind: 'planet', variant: 'jungle', seed: 3305 }, summary: 'It was a park planet once. The animals have never learned to fear anything.', fields: { climate: 'Warm', population: '0' }, ...orbit(470, 50) },
        { key: 'station', type: 'station', view: 'token', name: 'Arrival station', art: { kind: 'station', variant: 'spire', seed: 3306, color: '#a99be8' }, summary: 'It knows your name and has a room ready.', fields: { purpose: 'Welcoming guests', owner: 'Itself', population: '19' }, ...orbit(620, 345) },
        { key: 'fragments', type: 'planet', name: 'Broken fourth', art: { kind: 'planet', variant: 'shattered', seed: 3307 }, summary: 'The one place that shows violence. The cuts are very straight.', fields: { population: '0' }, ...orbit(680, 125) },
      ],
      notes: [{ text: 'Decide the real answer before you write a clue. Then decide who gets it wrong first.', color: 'violet', x: -560, y: -360 }],
    },
    relations: [{ from: 'station', to: 'capital', kind: 'route', note: 'An empty shuttle still flies this twice a day' }],
  },
  {
    id: 'nebula', category: 'Deep space',
    node: {
      type: 'phenomenon', name: 'Nebula', art: { kind: 'nebula', seed: 4001, color: '#c46fd0' }, tags: ['hiding place'],
      summary: 'A cloud nine light years across where sensors see nothing beyond a few kilometres. Pilots navigate it by memory, rope and song.',
      fields: { nature: 'Glowing gas and dust, thick with new stars', effect: 'Blinds sensors, swallows radio, stains hulls pink', explanation: 'The wreck of an old supernova. Local pilots say it is still growing' },
      doc: `Fleets avoid it, which makes it valuable to everyone else. Inside there are families who have charted a few private channels and sell passage by the ship, blindfold included. They steer by dropping buoys that play notes, each family with its own tune.

A tune can be stolen. When it is, the family retunes every buoy and lets the old song lead somewhere else.` + ask('What is hidden in the middle?', 'Who has recently bought passage for forty ships?', 'What do the pilots hear on channels where nobody has placed a buoy?'),
    },
  },
  {
    id: 'black-hole', category: 'Deep space',
    node: {
      type: 'phenomenon', name: 'Black hole', art: { kind: 'blackhole', seed: 4002 }, tags: ['time', 'danger'],
      summary: 'A black hole with a station in slow orbit, close enough that a year aboard is thirty outside. People go there to wait.',
      fields: { nature: 'Black hole of about nine solar masses', effect: 'Slows time for anyone who orbits low', explanation: 'Well understood. The queue to use it is the mystery' },
      doc: `The customers are the incurably ill, waiting for a cure. Investors, waiting for a bond to mature. A deposed queen and her entire court. Each pays for a berth on the low orbit and steps out into a future that has mostly forgotten them.

The station's staff work in shifts of a single day and come home a month older than they should be in everyone's eyes but their own. They tend to marry each other.

One berth is booked under a name that will not be born for another six years.` + ask('Who made the booking?', 'What is the queen waiting for?', 'What does the outside world owe to people who return?'),
    },
  },
  {
    id: 'asteroid-belt', category: 'Deep space',
    node: {
      type: 'phenomenon', name: 'Asteroid belt', art: { kind: 'belt', seed: 4003 }, tags: ['mining'],
      summary: 'Two million charted rocks and a few thousand prospectors, spread so thin that most have never met their neighbours in person.',
      fields: { nature: 'Rock and metal that never became a planet', effect: 'Makes a few people rich and the rest peculiar', explanation: 'A failed world. Some miners insist the pieces fit together' },
      doc: `Claims are staked by painting a number on the rock and lodging it by radio. Disputes are settled by whoever gets there first with a paint gun. There is an evening broadcast where prospectors read out their position, their health and one thing they saw that day. Missing two nights in a row brings a neighbour, who may take three weeks to arrive.

Company tugs have started towing rocks away with the claim numbers still on them.` + ask('What did somebody describe on the broadcast just before going quiet?', 'What would unite people who chose to live alone?'),
    },
  },
  {
    id: 'derelict-field', category: 'Deep space',
    node: {
      type: 'region', name: 'Derelict field', art: { kind: 'belt', seed: 4004 }, tags: ['salvage', 'war grave'],
      summary: 'Four hundred warships from a battle that both sides claim to have won. Legally it is a cemetery, and in practice it is a quarry.',
      fields: { control: 'A veterans\' trust, with one patrol boat', importance: 'Weapons, reactors, and the names of the dead', danger: 'Live mines, and automatic guns that still know who the enemy was' },
      doc: `Salvagers work at the edges with cutting torches and a rough etiquette. Personal effects go into a box and the box goes to the trust, no questions asked. Anyone who sells a dead man's letters finds their air hose cut.

The centre of the field is untouched, because the flagship there is still powered. Every few years it broadcasts a surrender. It has never been clear which side the offer is addressed to, or who is sending it.` + ask('Who is alive, or awake, on the flagship?', 'What really ended the battle?', 'Which present-day leader would be ruined by the logs?'),
      children: [
        { type: 'ship', name: 'Silent flagship', art: { kind: 'ship', variant: 'hulk', seed: 4005, color: '#7e8a99' }, summary: 'Holed in thirty places and still running its lights. The guns follow anything that comes within a hundred kilometres.', fields: { class: 'Capital ship, wrecked', crew: 'Unknown', armament: 'Two turrets that work' } },
        { type: 'location', name: 'Salvage camp', summary: 'Nine hulls welded into a ring. The bar keeps a wall of unclaimed photographs.', fields: { kind: 'Camp and market', owner: 'Whoever arrived first this season', mood: 'Rough, superstitious, kind to newcomers' } },
      ],
    },
  },
  {
    id: 'contested-border', category: 'Deep space',
    node: {
      type: 'region', name: 'Contested border', art: { kind: 'nebula', seed: 4006, color: '#d9694f' }, tags: ['war', 'politics'],
      summary: 'Six systems that have changed hands eleven times in a century. Shopkeepers keep both flags behind the counter.',
      fields: { control: 'Two powers, alternately', importance: 'The only short route between their capitals', danger: 'Patrols from either side, papers that expire overnight, unexploded everything' },
      doc: `People here speak both languages badly on purpose. They marry across the line, teach two histories, and hold weddings in the week when the new governor has not yet learned where anything is. Taxes are paid to whoever asks, with a receipt, and the receipts are shown to the next one.

Each capital believes the population is secretly loyal to it. Each has files to prove it, supplied by the same three informants.

Now a movement has started that wants neither flag. It is popular and both sides are frightened of it.` + ask('Who are the three informants?', 'What would peace cost the people who live off the war?', 'Which side acts first against the new movement?'),
      children: [
        { type: 'settlement', name: 'Twice-named town', summary: 'It has two names and answers to either. The old bridge is rebuilt after every war by the same family.', fields: { population: '180,000', government: 'A mayor who has served both sides', trade: 'Customs work, bridge building, rumour' } },
      ],
    },
  },
  {
    id: 'dead-zone', category: 'Deep space',
    node: {
      type: 'region', name: 'Dead zone', art: { kind: 'nebula', seed: 4007, color: '#5b6b7a' }, tags: ['hazard', 'mystery'],
      summary: 'A stretch of space where faster-than-light drives stop working. Crossing it at ordinary speed takes eleven years.',
      fields: { control: 'Nobody', importance: 'It lies across the direct route to the richest worlds', danger: 'Drives fail at the edge without warning, and rescue is a decade away' },
      doc: `Charts mark the edge with a red line and a margin of error. The margin has grown. Ships that drop out inside must burn for the nearest edge, and most did not pack food for that.

There are people in there. Descendants of stranded crews have made a life around a few cold rocks, trading at walking pace. They call the outside "the fast". They do not all want to be rescued, and some have made it known that they consider the zone a protection.` + ask('Is the zone natural, and is it aimed?', 'What do the people inside think they are protected from?', 'Who already knows it is growing?'),
    },
  },
  {
    id: 'wandering-signal', category: 'Deep space',
    node: {
      type: 'phenomenon', name: 'Wandering signal', art: { kind: 'nebula', seed: 4008, color: '#5fc0d6' }, tags: ['signal', 'mystery'],
      summary: 'A repeating transmission with no ship behind it, always moving, never twice from the same place. It is forty seconds long and somebody is humming.',
      fields: { nature: 'A radio source without an object', effect: 'Listeners find they know the next note', explanation: 'An echo of an old broadcast. The mathematicians who proved it have since asked for their paper back' },
      doc: `It was logged first by a freight pilot, who took it for a colleague with an open microphone and hummed along. The recording from the following week has a second voice in it.

Since then eleven crews have reported the signal. Each recording contains one more voice than the last. The families of two missing crews say they can identify somebody. A chart of all known positions looks random until it is plotted against time, when it becomes a curve that will pass through an inhabited system next spring.` + ask('Whose voice was the first?', 'What does joining in actually do?', 'Who wants the curve kept secret?'),
    },
  },
  {
    id: 'galaxy-kit', category: 'Deep space',
    node: {
      type: 'galaxy', name: 'Whole galaxy', art: { kind: 'galaxy', variant: 'spiral', seed: 4100 }, tags: ['kit', 'map'],
      summary: 'A spiral galaxy divided into four regions by how far each lies from money. A starting map to redraw as your powers take shape.',
      fields: { shape: 'Barred spiral', size: 'Nine months to cross, if every gate opens on time', travel: 'Gates in the core, private drives further out, luck beyond that' },
      doc: `Distance here means distance from a gate. [The old core](world:$core) is dense with them, so its people think of the galaxy as small. In [The far rim](world:$rim) a letter takes a year and arrives with the news already wrong.

Between them lie [The trade arm](world:$arm), which grows rich on carrying things across, and [The lost quarter](world:$lost), where every gate went dark in the same hour and has stayed dark for three hundred years. The core still prints maps that show it as "temporarily unavailable".` + ask('What happened in the hour the gates went dark?', 'Who built the gates, and can anyone make another?', 'Where in all this does your story begin?'),
      children: [
        { key: 'core', type: 'region', name: 'The old core', art: { kind: 'nebula', seed: 4101, color: '#f2b84b' }, summary: 'Crowded, ancient and lit all night. Every fashion starts here and every debt is owed here.', fields: { control: 'Several old powers in a balance they call peace', importance: 'Most of the gates, most of the money', danger: 'Lawyers, tolls, being noticed' }, x: 300, y: 240 },
        { key: 'arm', type: 'region', name: 'The trade arm', art: { kind: 'nebula', seed: 4102, color: '#5fb8a6' }, summary: 'A long curve of ports and free cities living on traffic between core and rim. Loyal to schedules.', fields: { control: 'Port cities and the guilds that own them', importance: 'All freight passes through', danger: 'Pirates with investors' }, x: 700, y: 60 },
        { key: 'rim', type: 'region', name: 'The far rim', art: { kind: 'nebula', seed: 4103, color: '#7fa8f0' }, summary: 'Thin stars, small colonies, long silences. People come here to start again and are surprised to find neighbours.', fields: { control: 'Nobody for long', importance: 'Unclaimed worlds', danger: 'Distance' }, x: 780, y: 440 },
        { key: 'lost', type: 'region', name: 'The lost quarter', art: { kind: 'nebula', seed: 4104, color: '#8a6fae' }, summary: 'Two thousand settled worlds that stopped answering in a single hour. Its light is still arriving, and it looks normal.', fields: { control: 'Unknown', importance: 'Everyone had family there', danger: 'Nobody has come back to say' }, x: -120, y: 440 },
      ],
      notes: [
        { text: 'Rename the regions the way locals would, then the way their enemies would.', color: 'yellow', x: -100, y: 60 },
        { text: 'Drop your empires onto this board and see which ones touch.', color: 'blue', x: 330, y: 540 },
      ],
    },
    relations: [
      { from: 'core', to: 'arm', kind: 'trades', note: 'Finished goods out, raw goods in' },
      { from: 'arm', to: 'rim', kind: 'route', note: 'Monthly convoy' },
      { from: 'core', to: 'lost', kind: 'route', note: 'Dark for three hundred years' },
    ],
  },
]
