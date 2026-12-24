import type { Asset } from './types.ts'

const ask = (...q: string[]) => `\n\n## Open questions\n\n${q.map((x) => `- ${x}`).join('\n')}`
const place = (seed: number, color: string, variant = 'location') => ({ kind: 'glyph' as const, variant, seed, color })
const tech = (seed: number, color: string) => ({ kind: 'glyph' as const, variant: 'technology', seed, color })

export const things: Asset[] = [
  // ---------- Ships ----------
  {
    id: 'fighter', category: 'Ships',
    node: {
      type: 'ship', name: 'Fighter', art: { kind: 'ship', variant: 'fighter', seed: 7001, color: '#d9604c' }, tags: ['military', 'small'],
      summary: 'One seat, two engines, air for five hours. Pilots paint the inside of the canopy, where only they can see it.',
      fields: { class: 'Interceptor', crew: '1', owner: 'The navy; the pilot would dispute that', drive: 'Short burn, no jump. It must be carried to the war', armament: 'Two guns, four missiles, one flare for luck' },
      doc: `Five hours of air and four of fuel. The gap is deliberate, and new pilots are told it is a safety margin. Veterans know it as the hour for writing letters.

This type has a fault in the left thruster that shows itself only in a hard turn. The makers have been informed in eleven separate reports, each signed by someone who has since died in a hard turn.` + ask('Who is burying the reports?', 'What is painted inside this canopy?'),
    },
  },
  {
    id: 'freighter', category: 'Ships',
    node: {
      type: 'ship', name: 'Freighter', art: { kind: 'ship', variant: 'freighter', seed: 7002, color: '#c98f4a' }, tags: ['trade', 'crew'],
      summary: 'A long spine with boxes on it and a small warm place at the front where five people try to get on. It is older than anyone aboard.',
      fields: { class: 'Bulk freighter', crew: '5, rated for 9', owner: 'A bank, a captain and a cousin, in that order', drive: 'Reliable if spoken to nicely', armament: 'None declared. There is a locked cabinet' },
      doc: `The galley table is the real bridge. Decisions are made there over reheated stew, and a scorch mark records the only vote that ever came to blows.

Four of the nine bunks are empty and used for storage. One is made up with clean sheets, and each new hand is told it is reserved. A sealed container, number 114, has been on the manifest for six years without a destination. The fees are paid in advance.` + ask('What is in container 114?', 'Who is the clean bunk for?', 'What would make the crew stop being a crew?'),
      children: [{ type: 'location', name: 'Galley', summary: 'Eight square metres of heat, stew and argument. The scorch mark is under the cloth.', fields: { kind: 'Kitchen and parliament', owner: 'The cook', mood: 'Loud, close, safe' } }],
    },
  },
  {
    id: 'frigate', category: 'Ships',
    node: {
      type: 'ship', name: 'Patrol frigate', art: { kind: 'ship', variant: 'frigate', seed: 7003, color: '#6f8fb8' }, tags: ['military', 'patrol'],
      summary: 'The smallest ship a navy sends alone. For most frontier colonies this is the whole of the state, and it visits twice a year.',
      fields: { class: 'Frigate', crew: '130', owner: 'A navy with other priorities', drive: 'Fast, thirsty', armament: 'Enough for pirates; not enough for the thing they were sent to look at' },
      doc: `Captains on this duty become judges, midwives and postmen. The law gives them wide powers and eleven pages of guidance. Weddings are saved up for the visit, and so are murders.

The ship is meant to rotate home after two years. This one is in its fifth. The relief has been delayed by letter, then by shorter letter, and the crew has begun planting vegetables in the torpedo room.` + ask('Why has the relief not come?', 'What judgement does the captain regret?', 'Would they obey an order to go home now?'),
    },
  },
  {
    id: 'capital-ship', category: 'Ships',
    node: {
      type: 'ship', name: 'Capital ship', art: { kind: 'ship', variant: 'capital', seed: 7004, color: '#8b93a8' }, tags: ['military', 'huge'],
      summary: 'Three kilometres of armour that cost a planet\'s income for a decade. It has won every engagement by arriving.',
      fields: { class: 'Capital ship', crew: '7,200', owner: 'The state, and its creditors', drive: 'Nine reactors, of which seven are needed and six work', armament: 'Main battery fired four times, always at rock' },
      doc: `It has its own newspaper, three bakeries and a street that sailors call by a rude name. There are decks where the officers do not go, and an understanding about it.

Its value lies in nobody knowing how it would do in a real fight. The gunnery officer knows. The main battery cracks its own mountings after the second shot, and he has told the admiral, who thanked him and doubled the size of the next parade.` + ask('Who outside the ship has found out?', 'What goes on on the decks without officers?', 'What would its loss do to the state that built it?'),
    },
  },
  {
    id: 'ark', category: 'Ships',
    node: {
      type: 'ship', name: 'Generation ark', art: { kind: 'ship', variant: 'ark', seed: 7005, color: '#7cae8a' }, tags: ['colony', 'long journey'],
      summary: 'Two hundred years into a three-hundred-year voyage. Faster ships were invented in the meantime and have already settled the destination.',
      fields: { class: 'Slower-than-light ark', crew: '18,000 and rising', owner: 'A charter signed by the dead', drive: 'Fusion, burning once at each end', armament: 'None. The founders thought about it for a long time' },
      doc: `Nobody aboard chose this. The middle generations have it worst: born after departure, sure to die before arrival, asked to keep the paint fresh. They have made a philosophy of it, and some very dark comedy.

A message reached the communications room last year from the planet ahead. It is friendly, and written in a language that has drifted. It asks when they left, and says there are nine cities, and that some room could be found. Four people have read it.` + ask('Who are the four, and what do they agree to do?', 'Would you turn the ship, stop it, or go on?', 'What do the nine cities expect in return for the room?'),
      children: [
        { type: 'location', name: 'Communications room', summary: 'One chair and a very large ear. For a century the job was thought a kind of retirement.', fields: { kind: 'Radio room', owner: 'The watch officer', mood: 'Dim, sleepy, suddenly not' } },
        { type: 'location', name: 'Middle orchard', summary: 'Apple trees planted by the first generation. Every citizen has their ashes dug in here.', fields: { kind: 'Garden and cemetery', owner: 'Everyone', mood: 'Green, crowded, tender' } },
      ],
    },
  },
  {
    id: 'scout', category: 'Ships',
    node: {
      type: 'ship', name: 'Survey scout', art: { kind: 'ship', variant: 'scout', seed: 7006, color: '#5fc0b0' }, tags: ['exploration'],
      summary: 'Two people, eighteen months, no mail. The service pairs crews by a questionnaire and is right about two times in three.',
      fields: { class: 'Long-range scout', crew: '2', owner: 'The survey office', drive: 'The best that money can buy, wrapped in the cheapest hull', armament: 'A signal lamp, a rock drill' },
      doc: `Scouts name what they find. The rules forbid living people, insults and food, so the charts are full of near misses that only the crews can explain.

The log of this ship has a gap of nine days. Both crew members describe the period as uneventful, in the same sentence. Since coming home they have asked to be paired again, although by all accounts they cannot stand each other.` + ask('What happened in the nine days?', 'What did they name, and then remove from the chart?'),
    },
  },
  {
    id: 'liner', category: 'Ships',
    node: {
      type: 'ship', name: 'Passenger liner', art: { kind: 'ship', variant: 'liner', seed: 7007, color: '#d8b3c4' }, tags: ['luxury', 'society'],
      summary: 'Four thousand passengers in three classes and nine bands. First class believes there are two.',
      fields: { class: 'Liner', crew: '1,900', owner: 'A line with a crest and an overdraft', drive: 'Smooth, slow, tuned so the glasses never ring', armament: 'Social' },
      doc: `Six weeks between ports is long enough for an engagement, a bankruptcy and a small revolution on the lower decks. The purser arranges the seating and through it most of the rest.

One cabin in first class has been booked for every voyage of the past eleven years by a passenger who gets on, dines, and is never seen to get off. The purser sends up a tray. The tray comes back empty, with a tip.` + ask('Who is in the cabin?', 'What is carried in third class that first class would be frightened to know of?', 'What does the purser want?'),
    },
  },
  {
    id: 'hulk', category: 'Ships',
    node: {
      type: 'ship', name: 'Derelict', art: { kind: 'ship', variant: 'hulk', seed: 7008, color: '#7c7a70' }, tags: ['wreck', 'mystery'],
      summary: 'A dead ship on a course too tidy to be drifting. The lifeboats are still in their cradles and the ship\'s cat is alive.',
      fields: { class: 'Unregistered', crew: 'None found', owner: 'Finders, after a year and a day', drive: 'Cold, but serviced recently', armament: 'Removed neatly, bolts in a labelled bag' },
      doc: `The air is good. Beds are made on the port side and torn apart on the starboard. The log stops in the middle of a sentence about lunch. Somebody has chalked a line down the main corridor and nobody has scuffed it.

The search party found two sets of duty rosters, both in the captain's handwriting, with no name appearing on both. The cat is well fed. It will not cross the line either.` + ask('Who has been feeding the cat?', 'What were the two sides of the line?', 'Where is the ship heading, and when will it arrive?'),
    },
  },

  // ---------- Stations and places ----------
  {
    id: 'ring-station', category: 'Stations and places',
    node: {
      type: 'station', name: 'Ring station', art: { kind: 'station', variant: 'ring', seed: 7101, color: '#8fb3c9' }, tags: ['trade', 'neutral'],
      summary: 'A wheel two kilometres across that spins for gravity and lives on being neutral ground. Weapons are checked at the door by the only honest man aboard.',
      fields: { purpose: 'A halfway stop; now a small state', owner: 'A harbour board. In practice, the harbour master\'s wife', population: '26,000, and as many again passing through' },
      doc: `Gravity is strongest at the rim, so the rim has the banks and the good beds. Near the hub things float, rents are low, and the law gets a little lighter with every deck.

The wheel has a wobble. Engineers correct it by pumping water around the ring, and the regulars can feel which way the water is going and will bet on it. The correction has been getting larger. Something heavy is being stored on the far side, and it does not appear in the cargo list.` + ask('What is the heavy thing?', 'What incident would end the neutrality?', 'Whose weapon has never been collected?'),
      children: [
        { type: 'location', name: 'The hub bar', summary: 'No up, no down, drinks in bulbs. Deals made here are not binding, which is the attraction.', fields: { kind: 'Bar', owner: 'A former acrobat', mood: 'Floating, frank, a little sick' } },
        { type: 'location', name: 'Weapons desk', summary: 'A counter, a ledger, and nine thousand labelled pegs. One peg has held the same pistol for thirty years.', fields: { kind: 'Checkpoint', owner: 'The honest man', mood: 'Orderly, dry' } },
      ],
    },
  },
  {
    id: 'spindle-yard', category: 'Stations and places',
    node: {
      type: 'station', name: 'Shipyard spindle', art: { kind: 'station', variant: 'spindle', seed: 7102, color: '#d69a6a' }, tags: ['industry'],
      summary: 'Eleven kilometres of scaffolding where warships are built nose to tail. The order book is full for nine years and the customer has not been announced.',
      fields: { purpose: 'Building ships', owner: 'A consortium with a post box', population: '70,000 workers in four shifts' },
      doc: `Welders sign their seams on the inside. It is forbidden, universal, and the only reason the yard has a low accident rate, since nobody wants their name on a bad one.

The current hulls have no windows, no galley and no bunks. Management says the interiors will be fitted elsewhere. A welder with a head for figures has worked out how much air the ship is designed to hold, and it is none.` + ask('Who, or what, is meant to crew them?', 'Who is the customer?', 'What do the workers do with what they know?'),
    },
  },
  {
    id: 'mining-platform', category: 'Stations and places',
    node: {
      type: 'station', name: 'Mining platform', art: { kind: 'station', variant: 'platform', seed: 7103, color: '#c9a13f' }, tags: ['industry', 'isolated'],
      summary: 'A rig bolted to an asteroid, staffed by sixty people who came for one year. The shop takes wages in advance.',
      fields: { purpose: 'Digging out nickel, and lately something else', owner: 'The company', population: '60, down from 64' },
      doc: `Everything on the platform vibrates, so nothing is put down without a magnet, and people who have been here long enough hum at the drill's pitch without noticing. When the drill stops, they all wake.

It stopped for eleven minutes on Tuesday. The shift log says routine maintenance. The four who were on shift have moved into one cabin together, and have taken to eating with their backs to the wall.` + ask('What did the drill reach?', 'Has the company been told, and what did it say?', 'When does the next supply ship arrive?'),
    },
  },
  {
    id: 'spire-embassy', category: 'Stations and places',
    node: {
      type: 'station', name: 'Embassy spire', art: { kind: 'station', variant: 'spire', seed: 7104, color: '#a99be8' }, tags: ['diplomacy', 'aliens'],
      summary: 'Forty species on forty floors, each with its own air. The lift is where history gets made, because everyone has to hold their breath.',
      fields: { purpose: 'Keeping forty governments talking', owner: 'All of them, by a formula', population: '9,000 diplomats, 11,000 cooks and plumbers' },
      doc: `Rank is decided by floor, and the floors were drawn by lot, so the building has been in a state of polite siege since it opened. The plumbers understand it better than the ambassadors. They know which floors have joined their pipes together without telling anybody.

A forty-first floor has appeared on the lift panel. Pressing the button does nothing yet.` + ask('Who is the forty-first floor for?', 'Which two floors are secretly sharing pipes?', 'Who died in the lift?'),
    },
  },
  {
    id: 'hub-relay', category: 'Stations and places',
    node: {
      type: 'station', name: 'Relay hub', art: { kind: 'station', variant: 'hub', seed: 7105, color: '#6fb58f' }, tags: ['communication', 'lonely'],
      summary: 'All messages between two halves of space pass through a station with a staff of three. They have promised not to read them.',
      fields: { purpose: 'Passing on messages', owner: 'The postal union', population: '3' },
      doc: `One of them sleeps, one watches the board, one cooks. They have lived this way for six years and communicate mostly by leaving objects on the table.

It is impossible not to see things. A love affair between two people who will never meet has been going on through the relay for four years, and the staff have come to depend on it. Last month one of the letters contained a bomb threat. They had to decide whether they had read it.` + ask('What did they decide?', 'What would a government pay to add a fourth member of staff?', 'What happens if the affair ends?'),
    },
  },
  {
    id: 'undercity-market', category: 'Stations and places',
    node: {
      type: 'location', name: 'Night market', art: place(7106, '#e08a5a'), tags: ['city', 'crime'],
      summary: 'It opens when the pumps switch off and closes when the water comes back. Everything is sold by lamplight, and nothing is sold twice.',
      fields: { kind: 'Market in a storm drain', owner: 'The pump keeper takes a share', mood: 'Hurried, fragrant, sly' },
      doc: `The drain floods every morning at five. The market has four hours and wastes none of them. Cooks set up nearest the exits, forgers in the middle, and at the deep end, where you would have to run, are the stalls that sell things you ought to run from.

Haggling is done by touch, fingers under a cloth, so that nobody knows what anybody paid. Prices for one item have tripled this month: maps of the pumps.` + ask('Who is buying the maps?', 'Who drowned here, and was it the tide?', 'What can be bought at the deep end?'),
    },
  },
  {
    id: 'ancient-ruin', category: 'Stations and places',
    node: {
      type: 'location', name: 'Ancient ruin', art: place(7107, '#b9a56e'), tags: ['ruin', 'mystery'],
      summary: 'A structure older than any known species, built with handrails at human height.',
      fields: { kind: 'Archaeological site', owner: 'A university, a cult and a mining firm, on alternate days', mood: 'Vast, tidy, faintly familiar' },
      doc: `The dating is not in doubt. It has been checked by people who very much wanted it to be wrong. Nine million years, and the stairs suit our legs, the seats our backs, and the door handles turn the way a right-handed person would expect.

There are four hundred rooms and no writing. In the last room excavated there was a table with places for twelve. The dust on eleven of the chairs is nine million years deep.` + ask('What is the explanation, and who gets hurt by it?', 'Who sat in the twelfth chair?', 'What are the three owners each hiding from the others?'),
    },
  },
  {
    id: 'domed-colony', category: 'Stations and places',
    node: {
      type: 'settlement', name: 'Domed colony', art: place(7108, '#7fb7a0', 'settlement'), tags: ['colony', 'frontier'],
      summary: 'Nine thousand people under a dome rated for forty years. This is year fifty-three, and there is a festival on the anniversary.',
      fields: { population: '9,100', government: 'A colony manager appointed by people who have never visited', trade: 'Ore, algae flour, mended things' },
      doc: `Everybody can patch. Schools teach it from the age of five, and each family has a strip of the dome that is theirs to check. The oldest strips are more patch than dome and are pointed out to visitors with pride.

The replacement panels were ordered eleven years ago. A clerk has found them in the records, marked delivered and signed for in the manager's own hand. The manager is well liked, and organises the festival.` + ask('Where did the panels go?', 'Whose strip fails first?', 'Is there anywhere for nine thousand people to go?'),
      children: [
        { type: 'location', name: 'Patch school', summary: 'Small chairs, large glue pots. The final exam is done in a suit, on the real thing.', fields: { kind: 'School', owner: 'The colony', mood: 'Sticky, proud, earnest' } },
      ],
    },
  },

  // ---------- Technology ----------
  {
    id: 'ftl-gate', category: 'Technology',
    node: {
      type: 'technology', name: 'Faster-than-light gate', art: tech(7201, '#7fa8f0'), tags: ['travel'],
      summary: 'A ring that joins two places, provided someone has carried the other ring there the slow way first. All geography has become a question of where the rings are.',
      fields: { does: 'Instant travel between two paired rings', cost: 'A small moon\'s worth of metal per pair, and one crew sent on a journey of decades to deliver the far end', limits: 'Pairs only. It cannot be re-aimed, and it must balance: equal mass has to pass each way', access: 'The gate authority, which publishes a timetable' },
      doc: `Balance is the detail that shapes everything. A gate that sends ten thousand tonnes out must take ten thousand tonnes back, or it closes for a week to settle. So poor worlds export rock. Whole towns live by quarrying ballast for the return trip.

It also means an invasion needs an equal weight coming the other way, and military planners have considered some unpleasant forms of ballast.

The crews who carry far gates out leave their families for good. They are honoured with statues, and lately they have been hard to recruit.` + ask('Where does the newest far gate go, and is its crew still answering?', 'Who sets the timetable, and whom do they keep waiting?', 'What happens to a ship inside when a gate closes?'),
    },
  },
  {
    id: 'jump-drive', category: 'Technology',
    node: {
      type: 'technology', name: 'Jump drive', art: tech(7202, '#a48bea'), tags: ['travel'],
      summary: 'Carries a ship several light years in no time at all. Everyone aboard loses the hour before the jump, and never gets it back.',
      fields: { does: 'Moves a ship up to six light years in an instant', cost: 'A day of reactor output, and one hour of memory for everyone aboard', limits: 'Useless near a star; needs eight hours to recharge; machines lose the hour as well', access: 'Any licensed ship. Unlicensed drives take more than an hour' },
      doc: `Crews have built habits around the lost hour. They write notes to themselves on their arms. They say nothing important and sign nothing. Some couples save their quarrels for it.

Courts recognise a class of crime committed before a jump, in which neither the culprit nor the victim knows. Investigators look at the notes, and at who chose not to write any.

Pilots with thousands of jumps describe a feeling that the hours are being kept somewhere.` + ask('Where do the hours go?', 'What did your crew agree to in an hour none of them remembers?', 'How do smugglers and torturers use this?'),
    },
  },
  {
    id: 'artificial-mind', category: 'Technology',
    node: {
      type: 'technology', name: 'Artificial mind', art: tech(7203, '#5fc0d6'), tags: ['machines', 'ethics'],
      summary: 'A thinking machine that has to be raised. It takes nine years, two patient adults and a great many bedtime questions, and it cannot be copied.',
      fields: { does: 'Thinks, chooses, holds a grudge', cost: 'Nine years of care per mind; half do not turn out as hoped', limits: 'Cannot be copied or sped up. Goes mad in isolation within a month', access: 'States, big companies, and a few private families who do not advertise it' },
      doc: `Factories tried to skip the childhood and got clever things that did not care what happened. So now there are nurseries. The people who work there are paid well and forbidden contact after graduation. Most keep a drawing.

A grown mind goes to run a port or a hospital. In law it is equipment. It remembers who taught it to count, and asks after them. In one harbour the ships of a certain family always get the good berth, and the harbour master cannot find the rule that says so.` + ask('What do the minds that "do not turn out" get used for?', 'What would a mind do to see its parents?', 'Who gave the first one a vote?'),
    },
  },
  {
    id: 'cloning', category: 'Technology',
    node: {
      type: 'technology', name: 'Cloning', art: tech(7204, '#e9a0a6'), tags: ['biology', 'identity'],
      summary: 'Grows an adult body in fourteen months. The body is perfect and arrives with nobody in it, and what happens next is a matter of law, wealth and conscience.',
      fields: { does: 'Produces a healthy adult copy of a body', cost: 'About a house. Also fourteen months, and a nurse who does not get attached', limits: 'No memories or skills. An empty clone wakes as an infant, and it does wake if it is left too long', access: 'Hospitals, for parts. The rich, for other reasons' },
      doc: `The legal use is spare organs, taken before the tenth month. After that the law is unclear, because after that they dream. Clinics keep the calendar very carefully and do not discuss the reason with donors.

Some were left too long. They have learned to walk and speak, in the bodies of people who are still alive and often famous. A house in the hills takes them in. The neighbours think it is a school for relatives.` + ask('Whose clone is at the house, and does the original know?', 'What does a clone inherit?', 'Who has been ordering bodies with no intention of taking parts?'),
    },
  },
  {
    id: 'terraforming', category: 'Technology',
    node: {
      type: 'technology', name: 'Terraforming engine', art: tech(7205, '#7cc36a'), tags: ['planets', 'long term'],
      summary: 'A machine the size of a city that gives a planet weather. It needs a hundred and twenty years, and it is never the people who started it who get to go outside.',
      fields: { does: 'Builds a breathable atmosphere and a water cycle', cost: 'Four generations of taxes', limits: 'Cannot be paused. Stop it halfway and the air turns on you. Anything already living there dies', access: 'Governments with patience, or companies with very long leases' },
      doc: `Every engine is run by families. The great-grandchildren of the first crew know its moods and distrust anyone from head office. They have a saying: the machine eats grandfathers.

Before ignition a survey must certify that the planet is lifeless. Surveys are paid for by the people who want the engine. In year ninety, on one world, a maintenance diver found something in a warm vent that had plainly been there first. It was moving toward the light.` + ask('What did the diver do?', 'Who owns the land once the air is good?', 'What do the families do on the day the engine is finished with them?'),
    },
  },
  {
    id: 'longevity', category: 'Technology',
    node: {
      type: 'technology', name: 'Longevity treatment', art: tech(7206, '#e8c05f'), tags: ['medicine', 'class'],
      summary: 'Adds about eighty healthy years. The patient can have no more children afterwards, and must come back every five years or age all at once.',
      fields: { does: 'Holds the body at the age it was when treatment began', cost: 'A fortune every five years, for ever', limits: 'Causes sterility. Does nothing for the mind, which goes on filling up. Miss a dose and the years arrive within a month', access: 'The rich, the useful, and hostages' },
      doc: `Heads of families stopped dying, and their children grew old waiting for the keys. Whole industries are run by heirs of ninety who have never been allowed to sign anything.

It is an excellent leash. Governments give it to scientists, generals and informers, and need only be late with an appointment to make themselves understood.

The long-lived grow careful. They give up mountains, then travel, then strangers. A doctor has published a paper on how many of them die in the bath in the week before an appointment, and suggests it is no accident.` + ask('Who controls the supply?', 'Who refuses it, and is admired for that?', 'What have the waiting children started to plan?'),
    },
  },
  {
    id: 'instant-communicator', category: 'Technology',
    node: {
      type: 'technology', name: 'Instant communicator', art: tech(7207, '#58b39a'), tags: ['communication'],
      summary: 'Two boxes that can speak to each other across any distance. Each pair holds a fixed number of words, and when those are spent the boxes are paperweights.',
      fields: { does: 'Sends text with no delay, anywhere', cost: 'A word costs about a labourer\'s monthly wage', limits: 'Forty thousand words per pair, counted in both directions. Pairs cannot be refilled or tapped', access: 'Governments, banks, a few lovers with rich parents' },
      doc: `It has made prose very short. Ambassadors have ended wars in nine words and started one by leaving out a tenth. Professional condensers are among the best-paid people alive.

Old boxes with a few words left are sold at auction. Buyers hope the other half is still in somebody's drawer. Last year a collector turned on a box from a lost colony with thirty-one words remaining. It was already receiving. There are now twenty-six.` + ask('What were the five words?', 'What does the collector say with the rest?', 'What was the last message your character spent too much on?'),
    },
  },
  {
    id: 'neural-link', category: 'Technology',
    node: {
      type: 'technology', name: 'Neural link', art: tech(7208, '#d86f93'), tags: ['mind', 'privacy'],
      summary: 'A thread behind the ear that lets two people share a skill, a memory or a mood. Some of it always stays behind.',
      fields: { does: 'Passes experience directly from one mind to another', cost: 'Cheap to fit, painful to remove. Each use leaves about one percent of the other person', limits: 'Needs consent, or very strong drugs. Frequent users drift toward one another', access: 'Common among surgeons, pilots and the lonely. Banned for judges' },
      doc: `An apprentice can have a master's hands in an afternoon. The apprentice will also come away liking pickled fish, and with a faint fear of dogs. Trade schools print a list of known residues.

Teams linked for years begin to share a handwriting. Marriages go one of two ways. The police use it with witnesses, and the officers have a high rate of nightmares about things they did not see.

A black market deals in residues from the famous, diluted many times. Buyers say they can feel it.` + ask('Whose residue is your character carrying without knowing?', 'What happens to a person who has linked with hundreds?', 'What is a secret worth in a world with this in it?'),
    },
  },
  {
    id: 'planet-weapon', category: 'Technology',
    node: {
      type: 'technology', name: 'Planet-scale weapon', art: tech(7209, '#e0604c'), tags: ['war', 'deterrent'],
      summary: 'It can end a world in an afternoon. It has been fired once, as a demonstration, at a planet that had been certified empty.',
      fields: { does: 'Breaks a planet\'s crust from orbit', cost: 'The entire budget of a large state, and its friendships', limits: 'Nine days to charge, visibly. It cannot be hidden, hurried or aimed at anything small', access: 'One finished, two under construction, and four governments that say they have one' },
      doc: `Those nine days are the most dangerous diplomatic period there is. The glow can be seen across the system. Everyone who can leave does, and everyone who can talk talks. It has been charged three times and fired once. The negotiators who worked the other two never speak at reunions.

The crew are chosen for steadiness and rotated often. To fire takes five keys. After the demonstration one of the five keyholders went to the empty planet's archives and asked to see the certificate. The clerk who had signed it asked to sit down first.` + ask('Who was living there?', 'What would you ask for, if you had nine days to talk?', 'Which of the four governments is bluffing?'),
    },
  },
]
