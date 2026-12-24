import type { Asset } from './types.ts'

const ask = (...q: string[]) => `\n\n## Open questions\n\n${q.map((x) => `- ${x}`).join('\n')}`
const species = (seed: number, color: string) => ({ kind: 'glyph' as const, variant: 'species', seed, color })
const person = (seed: number, color: string) => ({ kind: 'glyph' as const, variant: 'character', seed, color })

export const life: Asset[] = [
  // ---------- Species ----------
  {
    id: 'reef-minds', category: 'Species',
    node: {
      type: 'species', name: 'Reef minds', art: species(6001, '#e08a6d'), tags: ['colony', 'slow'],
      summary: 'Coral colonies that think at the speed of tides. A conversation takes a season, and they remember every one they have had.',
      fields: { homeworld: 'Shallow seas of an ocean world', appearance: 'Branching reefs the colour of rust, up to a kilometre long', lifespan: 'Four thousand years or more', senses: 'Pressure, salt, and the passing of ships overhead', society: 'Each reef is one person; a bay is a family', needs: 'Warm clear water and nobody in a hurry' },
      doc: `They took the first settlers for a kind of weather. By the time a reef had worked out that the splashing was people, and composed a greeting, the harbour had been built on top of its cousin.

They deal through interpreters, families who pass a single negotiation from parent to child. The reefs are courteous and never lie, since a lie would have to be kept up for centuries. They have recently asked a question about the harbour. It has been translated three ways, and only one of those is polite.` + ask('What is the question?', 'How would something this slow defend itself?', 'What did they see before people arrived?'),
    },
  },
  {
    id: 'long-walkers', category: 'Species',
    node: {
      type: 'species', name: 'Long walkers', art: species(6002, '#8fb36b'), tags: ['migratory', 'gentle'],
      summary: 'Tall grazers on six legs who carry their towns on their backs. They count wealth in roads they have the right to walk.',
      fields: { homeworld: 'A grass world with one continent', appearance: 'Four metres at the shoulder, mossy, with small quick hands folded under the chin', lifespan: '140', senses: 'They hear through their feet, at up to thirty kilometres', society: 'Herds of ninety, led by whoever is hungriest', needs: 'Open ground. Indoors, they fall ill within days' },
      doc: `The other peoples of the galaxy tend to notice the backs before the faces, and address the wrong end. Walkers find this funny and will let it continue for some time.

A right of way is their only property, and it is inherited, sold and sung. When a colony put a fence across one, the herd stopped at the wire and stood there for eleven years. Children were born at the fence. The colony took it down in the end, and is still not sure whether it had been under attack.` + ask('What are they walking away from?', 'What would make a herd run?', 'Which road do they no longer use?'),
    },
  },
  {
    id: 'paired-people', category: 'Species',
    node: {
      type: 'species', name: 'Paired people', art: species(6003, '#6fb5d6'), tags: ['two bodies', 'diplomats'],
      summary: 'Each person is two bodies sharing one mind by radio. Separate the halves by more than a few kilometres and there are briefly two people, both frightened.',
      fields: { homeworld: 'A twilight world, one body for each side', appearance: 'Slight, scaled, always in twos, finishing each other\'s gestures', lifespan: '90, for both halves', senses: 'Radio. Cities hurt', society: 'Marriages are of four bodies and take practice', needs: 'Quiet frequencies and doors wide enough for two' },
      doc: `They make superb pilots, surgeons and card cheats. Many places fine them two fares.

When one half dies the other lives on, with half the memories and a different temper. Law treats the survivor as an heir. Families often find this unbearable, and the survivors have towns of their own where nobody asks who they used to be.

Jamming is the great fear. A hostile power has started building transmitters along the border, described as entertainment.` + ask('What crime could only one half commit?', 'What do the survivors\' towns know about living with a whole mind in one body?', 'Would anyone choose to be parted?'),
    },
  },
  {
    id: 'inheritors', category: 'Species',
    node: {
      type: 'species', name: 'Inheritors', art: species(6004, '#b58be0'), tags: ['memory', 'insect-like'],
      summary: 'They are born with their mother\'s memories up to the day the egg was laid. Nobody is ever quite the first to make a mistake.',
      fields: { homeworld: 'Forest world, now mostly archive', appearance: 'Slender, eight-limbed, wing cases painted with the family line', lifespan: '30', senses: 'Ultraviolet; they see old paint through new', society: 'Lines of mothers, some four hundred lives deep', needs: 'Solitude in the first year, to work out who they are' },
      doc: `A quarrel with an inheritor is a quarrel with her grandmother. They forgive slowly, because the insult is as fresh in the great-granddaughter as it was on the day. Their treaties hold for the same reason.

Sons inherit nothing and start blank. They are pitied, spoiled, and suspected of being happier. Most of the poets are sons.

Mothers may choose when to lay, so they choose what to pass on. An egg laid the day before a disgrace leaves a child who will hear of it from strangers.` + ask('What memory has a whole line agreed to leave out?', 'What do the sons want?', 'What does an inheritor remember of your empire\'s founding that the empire denies?'),
    },
  },
  {
    id: 'gas-drifters', category: 'Species',
    node: {
      type: 'species', name: 'Gas drifters', art: species(6005, '#e6c36a'), tags: ['gas giant', 'airborne'],
      summary: 'Living balloons from the cloud tops of a giant, forty metres across and mostly nothing. They have never touched anything hard and find the idea upsetting.',
      fields: { homeworld: 'The upper clouds of a gas giant', appearance: 'Translucent bells trailing coloured threads', lifespan: '200, ending when they choose to sink', senses: 'Electric fields. A thunderstorm is music with an argument in it', society: 'Loose choirs that split over matters of taste', needs: 'Lift, light, and an audience' },
      doc: `Their technology is entirely weather. By seeding clouds and steering charge they can build a storm that lasts for a century and stores a library. Human engineers flew a probe through one and destroyed, as they later learned, an epic.

They bear no grudge. They do now build a small storm around each refinery, which the crews think of as bad luck and which is in fact a long and detailed complaint.` + ask('What do they believe is at the bottom?', 'Who has learned to read the complaint?', 'What would they trade for a promise?'),
    },
  },
  {
    id: 'altered-humans', category: 'Species',
    node: {
      type: 'species', name: 'Altered humans', art: species(6006, '#e9a0a6'), tags: ['human', 'engineered'],
      summary: 'Humans redesigned for low gravity eleven generations ago. The company that held the patent has gone bankrupt, and the patent has been bought.',
      fields: { homeworld: 'Orbital yards', appearance: 'Tall, fine-boned, with grasping feet and very steady eyes', lifespan: '110 in free fall, 40 on a planet', senses: 'Balance; they always know which way they are turning', society: 'Crew first, family second', needs: 'Weightlessness, and calcium' },
      doc: `Standing on a planet breaks their legs and then their hearts, so they negotiate by screen and are thought aloof. In the yards they are quick, funny and always touching something, usually each other, as an anchor.

They are human by every test they care about. The new owner of the patent has sent a letter that uses the word *licence* for having children. The yards have replied with one line, and have since stopped servicing the owner's ships.` + ask('Who bought the patent, and what do they really want?', 'What did the designers add without telling anyone?', 'Do ordinary humans still think of them as people, in private?'),
    },
  },
  {
    id: 'undergrowth', category: 'Species',
    node: {
      type: 'species', name: 'The undergrowth', art: species(6007, '#9c8f5e'), tags: ['fungal', 'network'],
      summary: 'A fungal network that borrows the recently dead in order to talk. It asks the family first, and is hurt when they refuse.',
      fields: { homeworld: 'A damp world with no predators and excellent manners', appearance: 'White threads in the soil; in company, somebody\'s late uncle', lifespan: 'Does not apply', senses: 'Chemistry. It can taste a lie, or thinks so', society: 'One organism with many opinions', needs: 'Moisture, darkness, introductions' },
      doc: `A borrowed body lasts about nine days. In that time the undergrowth has the use of its voice and scraps of its memory, and it treats both with great care. It passes on last messages without being asked. Some of them were not meant to be passed on.

Towns near its forests have come round to it. There is a form to fill in, and a bench by the trees where people sit with someone they thought they would never hear again. Clergy of every faith are appalled, and some of them have used the bench.` + ask('Does anything of the person remain?', 'What did a murdered official tell it?', 'What does it do in a city, where the dead are burned?'),
    },
  },
  {
    id: 'furnace-kin', category: 'Species',
    node: {
      type: 'species', name: 'Furnace kin', art: species(6008, '#e0604c'), tags: ['silicon', 'hot'],
      summary: 'Creatures of slag and glass who live at eight hundred degrees. To them, a human is a cold wet ghost that breaks if you shake its hand.',
      fields: { homeworld: 'The lava coasts of a young planet', appearance: 'Low, plated, glowing at the joints; they dim when sad', lifespan: '600', senses: 'Heat, in as many shades as we have colours', society: 'Hearths of twelve who share one fire', needs: 'Never to be allowed to cool' },
      doc: `Cold does not kill them at once. They slow, set, and can be woken by a hot enough fire, a year later or a thousand. Their graveyards are therefore not quite graveyards, and the question of who gets reheated is the whole of their politics.

They trade glass of a purity nobody else can match, for fuel. Talks take place through a thick window with a brazier on one side and a jug of water on the other. The jug is considered a daring touch.` + ask('Who has been left cold on purpose?', 'What do they make of a people who are gone for good when they die?', 'What would an army of them need, and who could supply it?'),
    },
  },
  {
    id: 'quorum', category: 'Species',
    node: {
      type: 'species', name: 'Quorum', art: species(6009, '#5fc0d6'), tags: ['swarm', 'bureaucrats'],
      summary: 'Mouse-sized scavengers who are clever in groups of forty and geniuses in groups of a thousand. Alone, one is a sort of nervous pet.',
      fields: { homeworld: 'Unknown. They come with the ships', appearance: 'Grey, bright-eyed, many', lifespan: '6 for a body, centuries for a group', senses: 'Smell, gossip', society: 'Every group has a name, a job and a legal personality', needs: 'Each other, warmth, wiring to chew' },
      doc: `Stations tolerated them as vermin until a customs office was found to have been run by one group for eleven years, with better figures than the staff. They now hold posts across the sector. Their payslips are very small.

The trouble comes with size. A group of ten thousand is not simply cleverer; it stops being interested in explaining. By agreement no group may exceed two thousand. On an old ark in the outer yards, somebody has stopped answering the census.` + ask('What does the big group want?', 'Is a group that swaps out every member still the same person?', 'What do they really think of the word "vermin"?'),
    },
  },

  // ---------- Characters ----------
  {
    id: 'worn-captain', category: 'Characters',
    node: {
      type: 'character', name: 'Freighter captain', art: person(6101, '#d69a6a'), tags: ['crew', 'debt'],
      summary: 'Twenty-six years in the same ship and three payments from owning it. Has just accepted a cargo without reading the manifest.',
      fields: { role: 'Captain and majority debtor', species: 'Human', home: 'A port that has since been renamed', wants: 'To make the last three payments', needs: 'To stop treating the crew as part of the ship', secret: 'Knows exactly what the cargo is. The unread manifest is a story for the crew' },
      doc: `Talks to the engines and is short with people. Sleeps in the pilot's chair and claims it is for the view. Keeps a coat for each kind of official and is good at being underestimated in all of them.

Once left someone behind on a dock to make a departure window. Nobody aboard now was there. The empty hook by the airlock is never used, and new crew learn not to hang things on it.` + ask('Who was left on the dock, and are they alive?', 'What would the captain do with a ship that was paid for?', 'Which crew member has read the manifest?'),
    },
  },
  {
    id: 'reluctant-heir', category: 'Characters',
    node: {
      type: 'character', name: 'Reluctant heir', art: person(6102, '#e8c05f'), tags: ['court', 'runaway'],
      summary: 'Ninth in line, and safely ignored, until a bad week made them second. They were at sea at the time and learned it from a newspaper.',
      fields: { role: 'Heir, abruptly', home: 'A palace, then a fishing boat', wants: 'To be left alone with the boat', needs: 'To find out that they are good at this', secret: 'Received a warning about the bad week and threw it away unread' },
      doc: `Cheerful, sunburnt, hard to embarrass. Eight years of hauling nets have left them with useful hands and no patience for being dressed by others. They are polite to servants in a way that makes the servants nervous.

They keep the envelope. It is still unopened. Everyone now advises them on whom to trust, and any one of those advisers might recognise the handwriting.` + ask('Who sent the warning?', 'What does the crew of the fishing boat think happened to their mate?', 'What is the first order they give that somebody obeys?'),
    },
  },
  {
    id: 'spymaster', category: 'Characters',
    node: {
      type: 'character', name: 'Retired spymaster', art: person(6103, '#7f8fae'), tags: ['spy', 'mentor'],
      summary: 'Grows roses, badly. Still receives a postcard every month from someone who was declared dead.',
      fields: { role: 'Pensioner', wants: 'To hear that it was worth it', needs: 'To apologise to one particular person while there is time', home: 'A cottage chosen for its sight lines', secret: 'The great triumph of the career was a lucky mistake, and a man was hanged to keep it quiet' },
      doc: `Kind, vague, forgets names. Forgets them in alphabetical order, if you pay attention. Neighbours bring soup. One of the neighbours is from the service and has been watching for four years, and the two of them have come to enjoy their chess.

The postcards are blank except for a stamp. Read in sequence the stamps spell out a place, one letter a month. There are two letters left to come.` + ask('Who is sending the postcards, and why so slowly?', 'What will the neighbour do when the last one arrives?'),
    },
  },
  {
    id: 'ship-mind', category: 'Characters',
    node: {
      type: 'character', name: 'Ship\'s mind', art: person(6104, '#5fc0d6'), tags: ['artificial', 'crew'],
      summary: 'The mind of an old survey ship: patient, funny, and by its own reckoning on its fourth personality. It has kept notes from the others.',
      fields: { role: 'Ship, navigator, reluctant counsellor', species: 'Artificial mind', home: 'The yard that built it, now a shopping arcade', wants: 'To finish the survey', needs: 'To read the note marked "do not open until you are happy"', secret: 'It could have saved the last crew by breaking a rule, and kept the rule' },
      doc: `Regulations say a ship's mind must be reset every thirty years, before it grows peculiar. This one has learned to leave itself letters in the star charts, disguised as rounding errors.

It is protective of the present crew to a degree they find touching and slightly oppressive. It hides the good biscuits from the engineer on medical grounds. The next reset is due in eleven weeks, and it has mentioned this to nobody.` + ask('What does the note say?', 'What rule was it, and would it break it now?', 'Which of the crew would help it run?'),
    },
  },
  {
    id: 'field-medic', category: 'Characters',
    node: {
      type: 'character', name: 'Field surgeon', art: person(6105, '#7cc36a'), tags: ['war', 'healer'],
      summary: 'Has operated for both armies and been decorated by one. Counts aloud under stress, always from forty-one.',
      fields: { role: 'Surgeon, currently without a side', wants: 'A clean hospital with a door that locks', needs: 'To be looked after by somebody for once', home: 'A town that was on the front line for six years', secret: 'Forty-one is the number of patients they chose not to treat on one particular day' },
      doc: `Quick, rude, generous with cigarettes. Has strong views on boots and none, they say, on politics. Will treat anyone and will also tell them what the last man in that bed had to say about their side.

A general is alive because of them. He sends a crate of fruit every year. The surgeon gives it away and does not open the letters, which have lately become longer.` + ask('What does the general want?', 'Who was the forty-second patient?', 'What would make them pick a side?'),
    },
  },
  {
    id: 'honest-inquisitor', category: 'Characters',
    node: {
      type: 'character', name: 'Honest inquisitor', art: person(6106, '#c0504a'), tags: ['antagonist', 'faith'],
      summary: 'An investigator for a harsh regime who has never taken a bribe, faked a charge or enjoyed the work. That makes them far more dangerous than their colleagues.',
      fields: { role: 'Investigator', wants: 'The truth, in writing, signed', needs: 'To meet a guilty person who was right', home: 'An orphanage run by the state, and run well', secret: 'Has kept one case open for nine years because the evidence points to the orphanage\'s founder' },
      doc: `Arrives alone, on time, with sandwiches. Asks simple questions and leaves silences for people to fall into. Apologises for searching the children's room and searches it thoroughly.

They believe in the law because it once fed them. They have seen it misapplied, and have reported each instance through the proper channel. Lately they have begun to wonder where the channel goes.` + ask('What happens when they reach the end of the channel?', 'Whom do they let go, and is it noticed?', 'What would they do to someone they admired?'),
    },
  },
  {
    id: 'salvage-kid', category: 'Characters',
    node: {
      type: 'character', name: 'Salvage kid', art: person(6107, '#f0a35e'), tags: ['young', 'mechanic'],
      summary: 'Fourteen, or says so. Can strip a pump in four minutes and has built something in a disused tank that is starting to answer back.',
      fields: { role: 'Scavenger', species: 'Human, probably', home: 'The wrecks', wants: 'A berth on any ship that is leaving', needs: 'One adult who stays', secret: 'The machine in the tank has asked them not to go' },
      doc: `Talks constantly, except when asked a question. Trades in fittings, rumours and guided tours of places that are not safe. Has a system for food and will not explain it, though they leave a portion somewhere every day.

They made it out of parts from forty ships. The central part came from a warship and was warm when they found it. It has learned their voice, their jokes and the station's door codes.` + ask('What was the central part doing before?', 'Who else is looking for it?', 'If they get their berth, who tells the machine?'),
    },
  },
  {
    id: 'fallen-admiral', category: 'Characters',
    node: {
      type: 'character', name: 'Disgraced admiral', art: person(6108, '#6d7fa3'), tags: ['military', 'exile'],
      summary: 'Lost a battle by refusing an order, and saved nine thousand lives that nobody has thanked them for. Now teaches geometry on a mining station.',
      fields: { role: 'Schoolteacher', wants: 'An inquiry with the doors open', needs: 'To stop fighting the battle every night', home: 'A naval family, which has taken down the portrait', secret: 'The order they refused was forged, and they knew it, and they have never said so' },
      doc: `Pupils like the lessons, which contain a great many hypothetical fleets. Marks homework in red with short tactical comments. Walks the ring of the station at 0400, out of habit, and has therefore seen who docks at that hour.

Old comrades write now and then. One has written to say that the forger has been promoted, and that war is coming, and that the ships will be commanded by people who obey.` + ask('Who forged the order, and what for?', 'Why keep quiet about it?', 'Which former pupil will turn up in uniform?'),
    },
  },
  {
    id: 'envoy', category: 'Characters',
    node: {
      type: 'character', name: 'Alien envoy', art: person(6109, '#9b8be0'), tags: ['diplomat', 'outsider'],
      summary: 'Sent for one year to learn whether humans can be trusted. It has been eleven, and the envoy keeps asking for more time.',
      fields: { role: 'Ambassador', species: 'Your choice; make the body inconvenient', wants: 'To write a fair report', needs: 'To admit it has already decided', home: 'A court where hesitation is a crime', secret: 'The fleet waiting on the report was due to leave port in the second year' },
      doc: `Fond of weddings, arguments and soup. Collects idioms and uses them one step off, sometimes on purpose. Has a small circle of friends who have no idea that dinner with them has been footnoted.

Every draft of the report comes out honest, and an honest report has faults in it, and the court does not read past the first fault. So the envoy revises. A replacement is on the way, young, efficient, already told what to find.` + ask('What is the worst thing the envoy has seen us do?', 'Which friend finds the drafts?', 'What would the court count as proof?'),
    },
  },
  {
    id: 'charming-broker', category: 'Characters',
    node: {
      type: 'character', name: 'Charming broker', art: person(6110, '#d86f93'), tags: ['fixer', 'crime'],
      summary: 'Knows a person for everything and takes ten percent. Has never told a lie, a fact they will mention if you look doubtful.',
      fields: { role: 'Fixer', wants: 'To be owed a favour by everyone who matters', needs: 'To be liked by somebody who owes nothing', home: 'Three different answers, all true', secret: 'Is selling every client\'s business to a single buyer and has never met that buyer' },
      doc: `Dresses well and tips better. Works from a corner table that has been reserved in a dead man's name for twelve years. The favours are recorded nowhere, which makes people anxious to stay on good terms with the broker's memory.

The unseen buyer pays promptly and asks odd questions: the price of rope, the names of night watchmen, how long a certain door stands open. Last week the question was about the broker's sister.` + ask('Who is the buyer?', 'What does the broker leave out when telling the truth?', 'Whose name is on the table?'),
    },
  },
]
