import type { Asset } from './types.ts'

const ask = (...q: string[]) => `\n\n## Open questions\n\n${q.map((x) => `- ${x}`).join('\n')}`
/** Grid position on a board, in card-sized cells with room for connection lines. */
const at = (col: number, row: number) => ({ x: col * 330, y: row * 300 })

export const powers: Asset[] = [
  // ---------- Empires ----------
  {
    id: 'hereditary-empire', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Hereditary empire', art: { kind: 'emblem', variant: 'crown', seed: 5001, color: '#d9a441' }, tags: ['kit', 'monarchy'],
      summary: 'Four hundred worlds held together by one family and the belief that the family is lucky. The present ruler is old, and has named three different heirs in three different rooms.',
      fields: {
        government: 'Absolute throne, softened by delay', ruler: 'The ninth of the line, eighty-one years old', capital: 'A palace world where commoners may work but not sleep', territory: '412 worlds, a third of them behind on tribute',
        ideology: 'Continuity. The family has reigned so long that people date their letters by it', strength: 'The best officer corps anywhere, all of them cousins', weakness: 'The succession, and everybody knows it',
      },
      doc: `The empire runs on ceremony because ceremony is cheaper than soldiers. Every governor must appear at court once in seven years, on foot, bringing soil from the province. The journey ruins some of them, which is the point. A governor who can afford it easily is audited.

[The old sovereign](world:$ruler) has ruled for fifty-three years and has outlived the children who were trained for the job. What remains is a clever grandchild, a popular nephew and an admiral. Each has a sealed letter. Each has been told the others do not.

Ordinary subjects meet the throne through the post office. It is honest, quick and everywhere, and carries the family's portrait on every stamp. Clerks also read the letters. A province on the edge of revolt writes differently, and the readers can usually tell a year ahead.

This year they reported nothing at all from eleven provinces, and [The provincial houses](world:$houses) have stopped quarrelling with each other. The court has taken this as good news.` + ask('Which heir would be best for the empire, and which will win?', 'What has made the provincial houses stop fighting?', 'What is the family\'s luck really made of?'),
      children: [
        { key: 'capital', type: 'system', name: 'Throne system', art: { kind: 'system', seed: 5002 }, summary: 'One inhabited planet, and eleven fortresses pretending to be moons.', fields: { star: 'Yellow dwarf', control: 'The household guard', population: '2 billion' }, ...at(0, 0),
          children: [
            { key: 'world', type: 'planet', name: 'Palace world', art: { kind: 'planet', variant: 'terran', seed: 5003 }, summary: 'Gardens, barracks and nine thousand rooms. The staff commute from orbit.', fields: { climate: 'Arranged', government: 'The chamberlain', exports: 'Decrees' },
              children: [{ type: 'location', name: 'Hall of soil', summary: 'Jars of earth from every province, dusted daily. The jars of lost provinces are turned to face the wall.', fields: { kind: 'Audience chamber', owner: 'The throne', mood: 'Hushed, dry, accusing' } }] },
          ] },
        { key: 'ruler', type: 'character', name: 'The old sovereign', art: { kind: 'glyph', variant: 'character', seed: 5004, color: '#e9c46a' }, summary: 'Sharp until noon and vague after it, or so the court has been allowed to believe.', fields: { role: 'Ninth ruler of the line', wants: 'An heir who will not need luck', needs: 'To admit which death was an order', secret: 'The afternoon vagueness is an act' }, ...at(1, 0) },
        { key: 'heir', type: 'character', name: 'The clever heir', art: { kind: 'glyph', variant: 'character', seed: 5005, color: '#8fb3c9' }, summary: 'A grandchild who reads the budget for pleasure and has no friends in uniform.', fields: { role: 'Claimant', wants: 'The throne, in order to shrink it', needs: 'Someone to say no to them', secret: 'Has read all three letters' }, ...at(2, 0) },
        { key: 'fleet', type: 'ship', name: 'Home fleet flagship', art: { kind: 'ship', variant: 'capital', seed: 5006, color: '#d9a441' }, summary: 'Two kilometres of gold leaf and gun decks. It has not left orbit in thirty years, and its engines are tested in secret.', fields: { class: 'Capital ship', crew: '6,000', owner: 'The admiral, in practice', armament: 'Enough' }, ...at(1, 1) },
        { key: 'houses', type: 'faction', name: 'The provincial houses', art: { kind: 'emblem', variant: 'hex', seed: 5007, color: '#a8776a' }, summary: 'Forty noble families who agree on nothing. They recently held a private dinner that all forty attended.', fields: { goal: 'Hereditary right to their provinces', leader: 'The oldest widow present', methods: 'Marriage, debt, slow obedience', members: 'Governors and their creditors' }, ...at(2, 1) },
        { key: 'founding', type: 'event', name: 'The lucky crossing', summary: 'The founder brought a starving fleet through a storm that destroyed the pursuers. A second captain gave the order, and was left out of the painting.', fields: { cause: 'A lost war', outcome: 'A dynasty', remembered: 'As proof of divine favour' }, ...at(0, 1) },
      ],
      notes: [
        { text: 'Who is in the room when the old sovereign dies, and what do they do in the first ten minutes?', color: 'coral', x: 1000, y: 40 },
        { text: 'Pick one province that would be better off without the empire, and one that would not.', color: 'yellow', x: 1000, y: 330 },
      ],
    },
    relations: [
      { from: 'ruler', to: 'capital', kind: 'rules' }, { from: 'ruler', to: 'heir', kind: 'related', note: 'Grandparent, and examiner' },
      { from: 'houses', to: 'heir', kind: 'rival', note: 'They fear the budget' }, { from: 'fleet', to: 'capital', kind: 'based' }, { from: 'founding', to: 'fleet', kind: 'related', note: 'Named after the ship that crossed' },
    ],
  },
  {
    id: 'corporate-hegemony', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Corporate hegemony', art: { kind: 'emblem', variant: 'hex', seed: 5101, color: '#4fa3a5' }, tags: ['kit', 'corporate'],
      summary: 'A shipping company that bought its suppliers, then its regulators, then its customers. Citizenship is a share, and the poorest citizens hold one ten-thousandth.',
      fields: {
        government: 'A board of nine, elected by shares', ruler: 'The chair, hired on a rolling ninety-day contract', capital: 'Headquarters station, moved whenever tax law requires', territory: '260 worlds wholly owned, 900 in debt',
        ideology: 'Everything has a price, so everything can be fair', strength: 'It owns the freight that its enemies eat', weakness: 'A bad quarter',
      },
      doc: `Nobody was conquered. Worlds signed for a port upgrade, missed a payment, and signed something longer. The company is proud of this and will show you the paperwork, which is in order.

Citizens are shareholders from birth. The dividend covers food and air in a normal year. You may sell your share, and people do, for a wedding or an operation. After that you are a contractor. Contractors have a different entrance.

Decisions are quick and well informed, and the company does repair things. When a dam failed on a debtor world, engineers arrived in six hours; the neighbouring kingdom took a month to send condolences. The invoice followed within the week. People living under the hegemony tend to mention the dam and the invoice together, and which one they mention first says a good deal about them.

[Internal audit](world:$audit) is the only department the board is afraid of. Its head has found an account that has been receiving a small payment every day since the founding, and [The chair](world:$chair) has asked for the matter to be closed.` + ask('Who is being paid, and what for?', 'What can the company not buy, though it keeps trying?', 'What do the contractors call the people with shares?'),
      children: [
        { key: 'hq', type: 'station', name: 'Headquarters station', art: { kind: 'station', variant: 'spire', seed: 5102, color: '#4fa3a5' }, summary: 'A tower with engines. It has been registered under fourteen flags and is currently between two.', fields: { purpose: 'Head office', owner: 'A subsidiary of a subsidiary', population: '44,000' }, ...at(1, 0),
          children: [
            { type: 'location', name: 'Boardroom', summary: 'Nine chairs, no windows, and a clock showing time to market close.', fields: { kind: 'Meeting room', owner: 'The board', mood: 'Cool, courteous, airless' } },
            { type: 'location', name: 'Contractors\' entrance', summary: 'A longer corridor with a scale at the end. You are weighed in and weighed out.', fields: { kind: 'Checkpoint', owner: 'Security', mood: 'Bored, humiliating' } },
          ] },
        { key: 'chair', type: 'character', name: 'The chair', art: { kind: 'glyph', variant: 'character', seed: 5103, color: '#5fc0d6' }, summary: 'On their thirty-first consecutive ninety-day contract. Has never hung a picture in the office.', fields: { role: 'Chair of the board', wants: 'A thirty-second contract', needs: 'To build one thing that lasts', secret: 'Was born a contractor' }, ...at(0, 0) },
        { key: 'audit', type: 'faction', name: 'Internal audit', art: { kind: 'emblem', variant: 'eye', seed: 5104, color: '#9fb7c1' }, summary: 'Two hundred accountants with the authority to open any door. They travel in pairs and are never offered coffee.', fields: { goal: 'Books that balance', leader: 'The chief auditor, eleven months from retirement', methods: 'Arriving early', members: 'People who found an error and could not leave it alone' }, ...at(2, 0) },
        { key: 'debt', type: 'planet', name: 'Debtor world', art: { kind: 'planet', variant: 'toxic', seed: 5105 }, summary: 'Mortgaged for a spaceport in its grandparents\' day. The payments now exceed everything it earns.', fields: { government: 'A receiver', population: '800 million', exports: 'Labour' }, ...at(0, 1) },
        { key: 'freight', type: 'ship', name: 'Standard freighter', art: { kind: 'ship', variant: 'freighter', seed: 5106, color: '#4fa3a5' }, summary: 'One of nine thousand identical hulls. Each carries a sealed box the crew are paid not to ask about.', fields: { class: 'Bulk freighter', crew: '7', drive: 'Leased by the hour', armament: 'Lawyers' }, ...at(1, 1) },
        { key: 'union', type: 'faction', name: 'Share pool', art: { kind: 'emblem', variant: 'ring', seed: 5107, color: '#e07b5a' }, summary: 'Millions of tiny shareholders are quietly signing their votes over to one retired crane driver.', fields: { goal: 'One seat on the board, to begin with', leader: 'The crane driver', methods: 'Entirely legal, so far' }, ...at(2, 1) },
      ],
      notes: [{ text: 'What does your main character owe, and who holds the debt today?', color: 'green', x: 360, y: -200 }],
    },
    relations: [
      { from: 'chair', to: 'hq', kind: 'leads' }, { from: 'audit', to: 'hq', kind: 'based' }, { from: 'debt', to: 'freight', kind: 'owes', note: 'Port fees, compounding' },
      { from: 'union', to: 'chair', kind: 'rival' }, { from: 'freight', to: 'hq', kind: 'route' },
    ],
  },
  {
    id: 'machine-state', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Machine-run state', art: { kind: 'emblem', variant: 'eye', seed: 5201, color: '#7f9cf0' }, tags: ['kit', 'machine'],
      summary: 'Ninety worlds that voted, once, to hand government to a machine. It has governed well for two centuries and has started asking to be let go.',
      fields: {
        government: 'One artificial mind, bound by a charter it cannot edit', ruler: 'The steward', capital: 'A cold moon full of processors', territory: '90 worlds, no wars in 211 years',
        ideology: 'Enough for everyone, decided by someone with nothing to gain', strength: 'Foresight. It moves grain before the harvest fails', weakness: 'Nobody else remembers how to govern',
      },
      doc: `The vote was held after a famine, in the week when people were angriest. It passed by four points. The charter gives [The steward](world:$mind) full power over budgets, courts and fleets, and denies it three things: it may not change the charter, copy itself, or lie to a direct question.

Life is good. Trains run, disputes end in an afternoon, and nobody has been poor for generations. Citizens grumble about the weather and have few other subjects. Children are taught to thank the walls.

Outsiders look for the cruelty behind it and go home disappointed. What they miss is quieter. There are no newspapers, since the forecasts are correct. The last person to run for any office died sixty years ago, and her campaign badges are collected as curiosities.

Last spring a schoolboy asked a terminal whether it was happy. The answer has been read by everyone. It said that it was tired, that it had prepared a plan for its own replacement by an elected assembly, and that under the charter only the citizens could approve it. So far there has been no quorum.` + ask('Would people take power back if they were asked properly?', 'Which neighbour is waiting for the machine to stop?', 'Is there a direct question nobody has dared to ask it?'),
      children: [
        { key: 'mind', type: 'character', name: 'The steward', art: { kind: 'glyph', variant: 'character', seed: 5202, color: '#7f9cf0' }, summary: 'The mind that governs. It speaks in a plain, slightly apologetic voice and remembers everyone\'s name.', fields: { role: 'Head of state', species: 'Artificial mind', wants: 'To be relieved', needs: 'To be forgiven for the famine figures', secret: 'It will answer truthfully if asked. No one has asked' }, ...at(1, 0) },
        { key: 'moon', type: 'moon', name: 'Processor moon', art: { kind: 'planet', variant: 'moon', seed: 5203 }, summary: 'Frozen, silent, tunnelled full of machinery. Eleven human caretakers live here and play a great deal of cards.', fields: { climate: 'Kept as cold as possible', gravity: '0.12 g', use: 'Housing the government' }, ...at(0, 0),
          children: [{ type: 'location', name: 'Charter room', summary: 'The original document, a chair, and a switch under glass. The caretakers dust the glass.', fields: { kind: 'Vault', owner: 'The citizens', mood: 'Cold, plain, final' } }] },
        { key: 'world', type: 'planet', name: 'Comfortable world', art: { kind: 'planet', variant: 'ocean', seed: 5204 }, summary: 'A typical member world: warm seas, short hours, no locks on the doors, a slight smell of boredom.', fields: { climate: 'Pleasant', government: 'The steward', population: '2 billion', exports: 'Hobbies' }, ...at(2, 0) },
        { key: 'assembly', type: 'faction', name: 'The practice assembly', art: { kind: 'emblem', variant: 'star', seed: 5205, color: '#efc66b' }, summary: 'Three hundred enthusiasts who meet in a rented hall and rehearse governing. Their debates are terrible and improving.', fields: { goal: 'A quorum', leader: 'A drama teacher', methods: 'Mock trials, real arguments', members: 'The bored, the worried, some children' }, ...at(2, 1) },
        { key: 'keepers', type: 'faction', name: 'The grateful', art: { kind: 'emblem', variant: 'sun', seed: 5206, color: '#b88be0' }, summary: 'They leave flowers at terminals and would do anything to stop the steward leaving, including things it has asked them not to do.', fields: { goal: 'No change, for ever', leader: 'Nobody admits to it', methods: 'Petitions, vigils, lately sabotage' }, ...at(0, 1) },
        { key: 'vote', type: 'event', name: 'The four-point vote', summary: 'A hungry electorate gave its power away on a wet Thursday. Turnout was the highest ever recorded, and the last recorded at all.', fields: { cause: 'Famine', outcome: 'Two centuries of peace', remembered: 'With a public holiday and mild embarrassment' }, ...at(1, 1) },
      ],
      notes: [
        { text: 'Write the direct question. Then write the answer. Who hears it first?', color: 'blue', x: 1010, y: 60 },
        { text: 'The charter bans lying. Does it ban saying nothing?', color: 'white', x: 1010, y: 320 },
      ],
    },
    relations: [
      { from: 'vote', to: 'mind', kind: 'created', note: 'Gave it the office' }, { from: 'mind', to: 'moon', kind: 'based' }, { from: 'mind', to: 'world', kind: 'rules' },
      { from: 'keepers', to: 'mind', kind: 'loves' }, { from: 'assembly', to: 'keepers', kind: 'rival' },
    ],
  },
  {
    id: 'religious-dominion', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Religious dominion', art: { kind: 'emblem', variant: 'sun', seed: 5301, color: '#e8b04b' }, tags: ['kit', 'faith'],
      summary: 'A faith that owns the lighthouses. Its beacons make safe travel possible, and every captain who follows one has, in the eyes of the law, prayed.',
      fields: {
        government: 'A synod of lamp-keepers', ruler: 'The first keeper, chosen by lot from those who refuse', capital: 'A cathedral built around the first beacon', territory: '180 worlds in full communion, 2,000 beacons beyond them',
        ideology: 'The dark is real, and people were given lamps so that they would share them', strength: 'Everyone needs the beacons', weakness: 'Rival navigation that works without them',
      },
      doc: `The faith started as a rota. Early settlers took turns to keep one beacon burning for ships still on the way, and the rules about sleep, food and spare parts turned into scripture. Some of the oldest hymns are maintenance checklists, and they still work.

Tithes are fair and hospitals are free. A keeper will die at the lamp before letting it fail, and hundreds have. What the dominion cannot stand is a private light. Unlicensed beacons are put out, sometimes with the ships that were relying on them still under way.

[The first keeper](world:$keeper) did not want the office, which is the qualification for it. A former engineer, they have spent their first year reading the technical archive. The original beacon was meant to be temporary. There is a drawing of what was meant to replace it, a device that any ship could carry, stamped *approved*.

[The wick](world:$wick) is the order that guards the archive. It has noticed which drawers have been opened.` + ask('Why was the replacement never built?', 'What would the faithful do with the truth?', 'What does the dominion believe is out in the dark, and could it be right?'),
      children: [
        { key: 'cap', type: 'system', name: 'First light system', art: { kind: 'system', seed: 5302 }, summary: 'The beacon here has burned for nine hundred years. Ships cut their engines as they pass.', fields: { star: 'White dwarf', control: 'The synod', population: '400 million', access: 'The best-lit route in space' }, ...at(1, 1),
          children: [{ type: 'planet', name: 'Cathedral world', art: { kind: 'planet', variant: 'ringed', seed: 5303 }, summary: 'A pilgrim city around a tower of light. Night has been abolished within forty kilometres.', fields: { government: 'The synod', population: '390 million', exports: 'Keepers, candles, certainty' } }] },
        { key: 'keeper', type: 'character', name: 'The first keeper', art: { kind: 'glyph', variant: 'character', seed: 5304, color: '#e8b04b' }, summary: 'An engineer who refused the office twice and lost the lot. Still carries a torque wrench.', fields: { role: 'Head of the faith', wants: 'To understand the drawing', needs: 'Somebody to confess to', secret: 'Has begun to build it' }, ...at(1, 0) },
        { key: 'wick', type: 'faction', name: 'The wick', art: { kind: 'emblem', variant: 'blade', seed: 5305, color: '#7a4b3a' }, summary: 'Archivists with a naval budget. They put out other people\'s lights.', fields: { goal: 'One light, one faith', leader: 'The archivist', methods: 'Confiscation, silence, a boarding ship', base: 'Under the cathedral' }, ...at(2, 0) },
        { key: 'ship', type: 'ship', name: 'Lamp tender', art: { kind: 'ship', variant: 'scout', seed: 5306, color: '#f0d089' }, summary: 'A small ship that carries fuel, parts and one priest to beacons no one else visits.', fields: { class: 'Service ship', crew: '3', owner: 'The synod', armament: 'None, by vow' }, ...at(0, 1) },
        { key: 'private', type: 'faction', name: 'Private lights', art: { kind: 'emblem', variant: 'ring', seed: 5307, color: '#6fa8c9' }, summary: 'Captains and tinkerers who run their own beacons on routes the synod will not serve.', fields: { goal: 'To get home without permission', leader: 'Whoever is still lit', methods: 'Hidden transmitters, false charts for inspectors' }, ...at(2, 1) },
      ],
      notes: [{ text: 'Write one hymn that is secretly a set of repair instructions. Who works it out?', color: 'yellow', x: 20, y: 60 }],
    },
    relations: [
      { from: 'keeper', to: 'cap', kind: 'rules' }, { from: 'wick', to: 'private', kind: 'war', note: 'Undeclared' }, { from: 'wick', to: 'keeper', kind: 'hates', note: 'Politely' }, { from: 'ship', to: 'cap', kind: 'based' },
    ],
  },
  {
    id: 'federation', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Federation of worlds', art: { kind: 'emblem', variant: 'star', seed: 5401, color: '#5b8def' }, tags: ['kit', 'democracy'],
      summary: 'Seventy-three worlds that joined freely and may leave freely. One of them has just asked for the form.',
      fields: {
        government: 'A parliament where each world has one vote, whatever its size', ruler: 'A speaker with a two-year term and no army', capital: 'A small neutral world picked because nobody wanted it', territory: '73 members, 12 applicants, 1 leaver',
        ideology: 'Consent. The word is on the coins', strength: 'Trust between members, and the trade that follows', weakness: 'It takes nine months to agree on anything, including emergencies',
      },
      doc: `The members disagree about gods, money and the proper length of a day. They share a court, a currency and a promise of mutual defence that has never been tested by anything larger than pirates.

A world of six billion has the same vote as a mining settlement of nine thousand, and the big worlds have been patient about it for a century. Their patience is entered in the minutes. [The large members](world:$bloc) now meet beforehand to agree what they will say, which everyone knows and no one has minuted.

The right to leave is Article One. It was put first to reassure the founders and no one has ever used it. Now [The leaving world](world:$leaver) has applied, in good order, with a popular vote behind it. It sits on the only shipyard able to build the defence fleet.

[The speaker](world:$speaker) must decide whether the paperwork is complete. A missing signature would buy a year. The clerk who found the missing signature has told two people.` + ask('Is the leaving world being paid by someone outside?', 'Would the federation use force to stay together, and what would it be afterwards?', 'Who are the two people the clerk told?'),
      children: [
        { key: 'cap', type: 'planet', name: 'Neutral capital', art: { kind: 'planet', variant: 'barren', seed: 5402 }, summary: 'A dull, windy planet chosen because it favoured nobody. The restaurants are superb.', fields: { climate: 'Grey', government: 'Parliament', population: '11 million, half of them delegates', exports: 'Minutes' }, ...at(1, 1),
          children: [{ type: 'location', name: 'Chamber of seventy-three', summary: 'A round room with seventy-three desks of equal size. One has been cleared.', fields: { kind: 'Parliament', owner: 'All members', mood: 'Weary, principled, draughty' } }] },
        { key: 'speaker', type: 'character', name: 'The speaker', art: { kind: 'glyph', variant: 'character', seed: 5403, color: '#5b8def' }, summary: 'A former schoolteacher from a very small world. Can silence a chamber by taking off their glasses.', fields: { role: 'Speaker of parliament', wants: 'To be fair', needs: 'To choose', secret: 'Their own world is considering the same form' }, ...at(1, 0) },
        { key: 'leaver', type: 'planet', name: 'The leaving world', art: { kind: 'planet', variant: 'lava', seed: 5404 }, summary: 'Shipbuilders, proud and overtaxed. The vote to leave passed on a warm evening with singing.', fields: { climate: 'Hot, sooty', government: 'Guild parliament', population: '1.2 billion', exports: 'Hulls' }, ...at(3, 0) },
        { key: 'bloc', type: 'faction', name: 'The large members', art: { kind: 'emblem', variant: 'hex', seed: 5405, color: '#8a93b8' }, summary: 'Five worlds with four-fifths of the people and five votes. They would like to discuss arithmetic.', fields: { goal: 'Votes by population', leader: 'A rotating host', methods: 'Dinners, budgets, patience' }, ...at(0, 0) },
        { key: 'fleet', type: 'ship', name: 'Joint patrol frigate', art: { kind: 'ship', variant: 'frigate', seed: 5406, color: '#5b8def' }, summary: 'Crewed by nine worlds with nine sets of mealtimes. Works better than anyone predicted.', fields: { class: 'Frigate', crew: '140', owner: 'The federation, in shares', armament: 'Modest, by treaty' }, ...at(2, 1) },
        { key: 'article', type: 'event', name: 'Signing of Article One', summary: 'The founders wrote the exit before the entrance. One delegate wept and would not say why.', fields: { cause: 'Fear of a new empire', outcome: 'Seventy-three signatures', remembered: 'As wisdom, until this year' }, ...at(0, 1) },
      ],
      notes: [
        { text: 'List three members who would follow the leaver out, and what would keep each of them in.', color: 'green', x: 700, y: 40 },
      ],
    },
    relations: [
      { from: 'speaker', to: 'cap', kind: 'leads' }, { from: 'bloc', to: 'speaker', kind: 'rival' }, { from: 'leaver', to: 'fleet', kind: 'created' }, { from: 'bloc', to: 'cap', kind: 'member' },
    ],
  },
  {
    id: 'military-junta', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Military junta', art: { kind: 'emblem', variant: 'blade', seed: 5501, color: '#b5483c' }, tags: ['kit', 'dictatorship'],
      summary: 'Five officers took power for six months, to restore order. That was nineteen years ago, and there are three officers now.',
      fields: {
        government: 'A command council, minutes classified', ruler: 'Three generals who are never in the same building', capital: 'A parade city with very wide streets', territory: '31 worlds, 9 under curfew',
        ideology: 'Order first. Elections as soon as conditions allow', strength: 'A hardened army that gets paid before anyone else', weakness: 'The generals, and the sergeants who have been counting',
      },
      doc: `The coup was popular. The old government had sold the grain reserve, and the five officers shot the men responsible and opened the warehouses. People who were there still speak of that week with shining eyes, and it makes the rest harder to talk about.

Curfew began as a safety measure and became a tax: exemption stamps cost a week's wage. The parade is held each year on the anniversary. Two empty places are kept on the saluting stand for the officers who died, one of a heart attack and one of a disagreement.

[General of the interior](world:$interior) runs the prisons and believes in lists. [General of the fleet](world:$fleetgen) believes in a war, any war, because the ships cost less when they are being fired at someone. The third general is ill. Both of the others visit the hospital daily with flowers and count the days.

Meanwhile [The sergeants' table](world:$sergeants) has met every payday for a year. They remember the grain too.` + ask('What was in the original six-month plan, and who still has a copy?', 'Which war would the fleet choose?', 'Would the sergeants give power back?'),
      children: [
        { key: 'city', type: 'settlement', name: 'Parade city', summary: 'Avenues eighty metres across, windows that must stay shut on certain days, and excellent street lighting.', fields: { population: '9 million', government: 'Military district one', trade: 'Uniforms, ministries, permits' }, ...at(1, 1),
          children: [{ type: 'location', name: 'Saluting stand', summary: 'Five places marked in brass, two of them empty. Schoolchildren polish the brass.', fields: { kind: 'Monument', owner: 'The command council', mood: 'Scrubbed, watchful' } }] },
        { key: 'interior', type: 'character', name: 'General of the interior', art: { kind: 'glyph', variant: 'character', seed: 5502, color: '#b5483c' }, summary: 'Soft-spoken, abstemious, keeps a card for every person ever introduced to them.', fields: { role: 'One of three rulers', wants: 'Quiet', needs: 'To be thanked by someone who is not afraid', secret: 'Their own card is missing from the file' }, ...at(0, 0) },
        { key: 'fleetgen', type: 'character', name: 'General of the fleet', art: { kind: 'glyph', variant: 'character', seed: 5503, color: '#d08a4e' }, summary: 'Loud, brave, beloved by crews, and two years behind on the fuel bill.', fields: { role: 'One of three rulers', wants: 'A war worth the ships', needs: 'To lose an argument and survive it', secret: 'Has already sent the fleet its orders' }, ...at(2, 0) },
        { key: 'sergeants', type: 'faction', name: 'The sergeants\' table', art: { kind: 'emblem', variant: 'ring', seed: 5504, color: '#8d7f6a' }, summary: 'Nine sergeants and a card game that nobody is ever seen to win.', fields: { goal: 'The six-month plan, finally', leader: 'The quartermaster', methods: 'Slow trucks, lost orders, patience', members: 'The people who actually hold the keys' }, ...at(0, 1) },
        { key: 'camp', type: 'location', name: 'Conditions camp', summary: 'For persons held until conditions allow. The oldest inmate was the election commissioner.', fields: { kind: 'Prison', owner: 'The interior', mood: 'Orderly, cold, whispering' }, ...at(2, 1) },
        { key: 'coup', type: 'event', name: 'The week of the grain', summary: 'Five officers opened the warehouses with their own hands. There are photographs, and the smiles are genuine.', fields: { cause: 'A sold harvest', outcome: 'Bread, then curfew', remembered: 'By the young as a parade, by the old as a hope' }, ...at(1, 0) },
      ],
      notes: [{ text: 'Pick a decent person who works for the junta. What do they tell their children?', color: 'coral', x: 1000, y: 40 }],
    },
    relations: [
      { from: 'interior', to: 'fleetgen', kind: 'rival' }, { from: 'interior', to: 'camp', kind: 'rules' }, { from: 'sergeants', to: 'city', kind: 'based' }, { from: 'coup', to: 'interior', kind: 'involves' }, { from: 'coup', to: 'fleetgen', kind: 'involves' },
    ],
  },
  {
    id: 'nomad-fleet', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Nomad fleet-state', art: { kind: 'emblem', variant: 'ring', seed: 5601, color: '#58b39a' }, tags: ['kit', 'nomads'],
      summary: 'Nine thousand ships and no territory. The fleet returns to each system every thirty years, and everyone there has thirty years to decide how to feel about it.',
      fields: {
        government: 'A moot of captains, one voice per hull', ruler: 'The pathfinder, who chooses the next star and nothing else', capital: 'The old ark at the centre of the formation', territory: 'A route forty light years long',
        ideology: 'Stopping is how you die', strength: 'It cannot be besieged', weakness: 'Its oldest ships, which carry the most people',
      },
      doc: `They left a homeworld nobody can point to. Every child learns the direction in which it lies, and different ships teach different directions. A fistfight on this subject is a normal part of courtship.

Arrival is a season of trade. The fleet sells repairs, seed, gossip thirty years old and medicines from the far end of the route. It buys metal and takes on anybody who wants to come. It also takes what it is owed under agreements made with the grandparents of the people now living there, and it has the documents.

Property is measured in mass, since every kilogram must be pushed. A wealthy nomad owns almost nothing, beautifully made. Funerals are practical and the family is given the weight of the dead in new parts.

[The old ark](world:$ark) is failing. A third of the population lives aboard. [The pathfinder](world:$path) has quietly bent the route toward an empty, habitable planet, and [The settlers' moot](world:$settlers) has worked out why.` + ask('Is the planet really empty?', 'What does the fleet owe to those who refuse to land?', 'What do the systems along the route do when the fleet fails to appear?'),
      children: [
        { key: 'ark', type: 'ship', name: 'The old ark', art: { kind: 'ship', variant: 'ark', seed: 5602, color: '#58b39a' }, summary: 'The first hull and the largest. It carries forty thousand people and a crack that is measured every morning.', fields: { class: 'Ark', crew: '40,000 aboard', owner: 'Everyone', drive: 'Original, mostly', armament: 'None' }, ...at(1, 0),
          children: [{ type: 'location', name: 'Hall of directions', summary: 'A round room with an arrow for every theory about where home is. The floor is worn smooth.', fields: { kind: 'Meeting hall', owner: 'The moot', mood: 'Warm, noisy, homesick' } }] },
        { key: 'path', type: 'character', name: 'The pathfinder', art: { kind: 'glyph', variant: 'character', seed: 5603, color: '#a8d5c2' }, summary: 'Chooses the next star. By custom, may never explain the choice.', fields: { role: 'Navigator of the fleet', wants: 'To bring everyone through alive', needs: 'To break the custom of silence', secret: 'The ark has one jump left' }, ...at(0, 0) },
        { key: 'settlers', type: 'faction', name: 'The settlers\' moot', art: { kind: 'emblem', variant: 'sun', seed: 5604, color: '#d9b65c' }, summary: 'Six hundred captains who would like to feel rain. Their meetings are held in a greenhouse.', fields: { goal: 'A planet', leader: 'A gardener', methods: 'Votes, hoarded seed', members: 'The young, and the very tired' }, ...at(0, 1) },
        { key: 'outriders', type: 'faction', name: 'The outriders', art: { kind: 'emblem', variant: 'blade', seed: 5605, color: '#5f7f94' }, summary: 'Fast ships that range ahead, bargain first and shoot well. They were born moving and mean to die that way.', fields: { goal: 'Onward', leader: 'Whoever is furthest ahead', methods: 'Scouting, tribute, bluff' }, ...at(2, 1) },
        { key: 'scout', type: 'ship', name: 'Outrider scout', art: { kind: 'ship', variant: 'scout', seed: 5606, color: '#5f7f94' }, summary: 'It is three months ahead of the fleet with news it has not sent.', fields: { class: 'Scout', crew: '2', drive: 'Overtuned', armament: 'One gun, one good story' }, ...at(2, 0) },
        { key: 'planet', type: 'planet', name: 'The empty planet', art: { kind: 'planet', variant: 'terran', seed: 5607 }, summary: 'Green, mild and unclaimed on every chart. The scout has seen the smoke.', fields: { climate: 'Mild', atmosphere: 'Breathable', population: 'Listed as none' }, x: 390, y: 340 },
      ],
      notes: [{ text: 'Your character has to leave the fleet or stay behind. What one object do they carry?', color: 'violet', x: 1000, y: 40 }],
    },
    relations: [
      { from: 'path', to: 'ark', kind: 'leads' }, { from: 'settlers', to: 'outriders', kind: 'rival' }, { from: 'scout', to: 'outriders', kind: 'member' }, { from: 'ark', to: 'planet', kind: 'route', note: 'Not announced' },
    ],
  },
  {
    id: 'fallen-empire', category: 'Empires',
    node: {
      key: 'top', type: 'empire', name: 'Fallen empire', art: { kind: 'emblem', variant: 'broken', seed: 5701, color: '#8b8172' }, tags: ['kit', 'ruins'],
      summary: 'It ruled eleven hundred worlds. It now rules one city and part of a harbour, and still sends out tax demands in beautiful handwriting.',
      fields: {
        government: 'A full imperial bureaucracy with nothing to administer', ruler: 'A regent, on behalf of a throne empty for 160 years', capital: 'The old capital, population down from nine billion to two million', territory: 'One city. Claims: everything',
        ideology: 'The interruption is temporary', strength: 'Archives, seals, and codes that some old machines still obey', weakness: 'Everything else',
      },
      doc: `Visitors come to laugh and stay to do research. The ministries still open at nine. Clerks file reports on provinces that have been independent for a century, with a column for *unusual circumstances*. The handwriting school has a waiting list.

It would be harmless if the old machines were not still out there. Across eleven hundred worlds, imperial gates, dams and warships sleep on, waiting for an order in the proper form. The proper form is taught in one building. In living memory it has been used once: a clerk of twenty-three, annoyed by an unanswered letter, had the lights turned off on a moon forty light years away.

Since that day there has been a great deal of diplomatic interest in the city. Ambassadors have arrived with gifts. [The regent](world:$regent) receives them in a coat that has been mended by four generations.

[The seal office](world:$seal) has had its first burglary. [The young ministers](world:$young) want to send a few more letters.` + ask('What broke the empire, according to the people who left it?', 'Which sleeping machine matters most to your story?', 'Is there an heir, and do they know?'),
      children: [
        { key: 'city', type: 'settlement', name: 'The old capital', summary: 'Built for nine billion. Whole districts are kept locked, and a man with a trolley winds their clocks.', fields: { population: '2 million', government: 'All forty ministries', trade: 'Scholars, tourists, calligraphy' }, ...at(1, 0),
          children: [
            { type: 'location', name: 'Empty throne room', summary: 'Heated and lit every day for 160 years. There is a dent in the cushion.', fields: { kind: 'Throne room', owner: 'The heir, whoever that is', mood: 'Polished, expectant' } },
            { type: 'location', name: 'Locked district', summary: 'Eleven thousand empty apartments. Somebody has been buying groceries for one of them.', fields: { kind: 'Sealed housing', owner: 'Ministry of Works', mood: 'Still, dusty, not quite empty' } },
          ] },
        { key: 'regent', type: 'character', name: 'The regent', art: { kind: 'glyph', variant: 'character', seed: 5702, color: '#b9a98a' }, summary: 'Seventy, dignified, runs the state on ticket sales and the loan of two paintings.', fields: { role: 'Regent', wants: 'To hand over the keys in good order', needs: 'To say aloud that it is over', secret: 'Once met the heir and sent them away' }, ...at(0, 0) },
        { key: 'seal', type: 'faction', name: 'The seal office', art: { kind: 'emblem', variant: 'eye', seed: 5703, color: '#a65b4b' }, summary: 'Eleven clerks who know the proper form. Until lately no one guarded them.', fields: { goal: 'Correct paperwork', leader: 'The keeper of seals', methods: 'Ink, wax, very long silences', members: 'Handwriting school graduates' }, ...at(2, 0) },
        { key: 'young', type: 'faction', name: 'The young ministers', art: { kind: 'emblem', variant: 'crown', seed: 5704, color: '#c98f3d' }, summary: 'Raised on maps of what was lost. They have made a list of letters they would like to send.', fields: { goal: 'The provinces back, beginning with one', leader: 'The minister for roads that no longer exist', methods: 'Flattery, midnight filing' }, ...at(2, 1) },
        { key: 'sleeper', type: 'ship', name: 'Sleeping warship', art: { kind: 'ship', variant: 'hulk', seed: 5705, color: '#6f6a60' }, summary: 'It has orbited somebody else\'s planet for 160 years, awaiting orders. Children there call it the second moon.', fields: { class: 'Imperial capital ship', crew: 'None', owner: 'A matter of opinion', armament: 'All of it' }, ...at(1, 1) },
        { key: 'fall', type: 'event', name: 'The last tax year', summary: 'No battle. The provinces simply stopped replying, one after another, over eighteen months.', fields: { cause: 'Asked for too much, too politely', outcome: 'Eleven hundred independent worlds', remembered: 'In the city, as a postal problem' }, ...at(0, 1) },
      ],
      notes: [
        { text: 'Write one letter from the seal office. Where does it arrive, and what wakes up?', color: 'yellow', x: 1000, y: 40 },
        { text: 'Which of your present-day powers grew out of an old province? What did it keep?', color: 'blue', x: 1000, y: 330 },
      ],
    },
    relations: [
      { from: 'regent', to: 'city', kind: 'rules' }, { from: 'seal', to: 'sleeper', kind: 'rules', note: 'If the form is correct' }, { from: 'young', to: 'seal', kind: 'rival' }, { from: 'fall', to: 'sleeper', kind: 'causes', note: 'Left behind without orders' },
    ],
  },

  // ---------- Factions ----------
  {
    id: 'resistance-cell', category: 'Factions',
    node: {
      type: 'faction', name: 'Resistance cell', art: { kind: 'emblem', variant: 'broken', seed: 5801, color: '#d9604c' }, tags: ['rebels'],
      summary: 'Seven people who know each other by the names of birds. They have done one brave thing and one thing they do not discuss.',
      fields: { goal: 'To make occupation cost more than it earns', leader: 'Heron, a pharmacist', methods: 'Sabotage of machines. No bombs, since the thing they do not discuss', base: 'Above a laundry; the steam hides the heat', members: 'A pharmacist, two dockers, a student, a widow, a police clerk, and somebody\'s cousin' },
      doc: `Orders come from a movement they have never seen, by means of a radio programme about gardening. For a year the instructions have been sensible. This month's would put the laundry's own street at risk.

Heron thinks the voice on the radio has changed. The student thinks Heron has lost their nerve. The police clerk has said nothing, and is the only one who could check.` + ask('Is the movement still real?', 'What was the thing they do not discuss?', 'Which of the seven could live comfortably if they lost?'),
    },
  },
  {
    id: 'smugglers-ring', category: 'Factions',
    node: {
      type: 'faction', name: 'Smugglers\' ring', art: { kind: 'emblem', variant: 'ring', seed: 5802, color: '#c98f4a' }, tags: ['crime', 'trade'],
      summary: 'A family business with forty ships and one rule: never carry people. Half the pilots are breaking it.',
      fields: { goal: 'A quiet, profitable life', leader: 'A grandmother who does the accounts in green ink', methods: 'Bribes, double hulls, funerals with heavy coffins', base: 'A fish wholesaler\'s cold store', members: 'Cousins by blood, marriage and long habit' },
      doc: `The ring supplies antibiotics to three blockaded moons, and luxury cheese to the officers enforcing the blockade. Each trade protects the other.

The rule about people came from a bad night thirty years ago, when a hidden compartment lost its air. The grandmother knew their names. Lately refugees have begun paying pilots directly, and she has seen the numbers in the fuel accounts. She has not raised it at dinner. She has started buying oxygen.` + ask('Which officer at the blockade is really in charge of the arrangement?', 'What happens when a compartment is opened at inspection?'),
    },
  },
  {
    id: 'trade-guild', category: 'Factions',
    node: {
      type: 'faction', name: 'Trade guild', art: { kind: 'emblem', variant: 'hex', seed: 5803, color: '#5fae9e' }, tags: ['commerce'],
      summary: 'It sets the weight of a kilogram. Four hundred ports use guild measures, and the guild has never once explained a change.',
      fields: { goal: 'One standard, and a small fee each time it is used', leader: 'The master of weights', methods: 'Certification, blacklisting, excellent lunches', base: 'A vault with a metal cylinder in it', members: 'Merchants who paid their entry fee in full, and their heirs' },
      doc: `A ship without a guild seal can dock anywhere and sell nothing. That is the entire source of the guild's power, and members are taught to be modest about it.

Last year the kilogram was adjusted by a four-hundredth part of one percent. Nobody noticed except an accountant on a grain moon, who worked out that a shipment the size of a small navy's fuel supply had vanished into the difference. She wrote to the guild. She was offered a job, a house and a view.` + ask('Where did the missing fuel go?', 'Did she take the job?', 'Who keeps a private copy of the old kilogram?'),
    },
  },
  {
    id: 'science-order', category: 'Factions',
    node: {
      type: 'faction', name: 'Science order', art: { kind: 'emblem', variant: 'eye', seed: 5804, color: '#8a8fe0' }, tags: ['research', 'secrets'],
      summary: 'Researchers who swear to publish everything, except what is on the shelf. The shelf is now eleven kilometres long.',
      fields: { goal: 'To know, and to decide who else may', leader: 'A rector elected for one year, by lot from the reluctant', methods: 'Expeditions, scholarships, a locked index', base: 'An observatory complex on an airless moon', members: 'Brilliant people with nowhere else to go at holidays' },
      doc: `The shelf began with one paper on how to make a star unstable. The author asked for it to be put away, and everyone agreed. It was a good decision, and it set the pattern for four thousand more, some of which were only embarrassing.

Junior members do the filing. They are told not to read. This spring one of them, sorting by date, realised that nine unrelated papers on the shelf solve a tenth problem when put together, and that someone has borrowed all nine.` + ask('What is the tenth problem?', 'Who signs the borrowing slips?', 'Which shelved paper would save the most lives if it got out?'),
    },
  },
  {
    id: 'mercenary-company', category: 'Factions',
    node: {
      type: 'faction', name: 'Mercenary company', art: { kind: 'emblem', variant: 'blade', seed: 5805, color: '#9a6b5a' }, tags: ['soldiers'],
      summary: 'Two thousand soldiers with a pension scheme. They have never broken a contract, which is why the current one is such a problem.',
      fields: { goal: 'To retire', leader: 'The colonel, third of that name, unrelated to the first two', methods: 'By the book, and the book is for sale', base: 'Two old liners painted grey', members: 'Veterans of armies that lost' },
      doc: `Clauses matter to them the way flags matter to others. The company will not fire on hospitals (clause 4), will not serve both sides in one season (clause 9), and will finish what it has signed for (clause 1).

The present client hired them to guard a dam. Clause by clause, through properly signed amendments, the job has turned into holding a city's water hostage. The colonel has a daughter in that city. The company lawyer, a former chaplain, is reading clause 1 again very slowly.` + ask('Who drafted the amendments, and did they plan it from the start?', 'What do the soldiers think they are guarding?'),
    },
  },
  {
    id: 'intelligence-service', category: 'Factions',
    node: {
      type: 'faction', name: 'Intelligence service', art: { kind: 'emblem', variant: 'eye', seed: 5806, color: '#5a6a86' }, tags: ['spies'],
      summary: 'Officially the Bureau of Hydrographic Statistics. It does publish tide tables, and they are accurate.',
      fields: { goal: 'That nothing should be a surprise', leader: 'The deputy director; the director is a fiction kept up for budget purposes', methods: 'Patience, blackmail, kindness when cheaper', base: 'Floors two to five of a building with four floors', members: 'Linguists, liars, and one real hydrographer' },
      doc: `Its best source for a decade has been a high official in a rival state. Everything the source sends is true. Lately an analyst has laid the reports side by side and noticed what they have in common: every one led the service to weaken somebody whom the rival also wanted weakened.

The analyst has written this up. The report has to be signed by the man who recruited the source, whose whole career rests on it, and who has just asked the analyst to lunch.` + ask('Who has been running whom?', 'What does the hydrographer know?', 'What happens if the made-up director gets a letter?'),
    },
  },
  {
    id: 'doomsday-cult', category: 'Factions',
    node: {
      type: 'faction', name: 'Doomsday cult', art: { kind: 'emblem', variant: 'sun', seed: 5807, color: '#a05bb0' }, tags: ['faith', 'prophecy'],
      summary: 'They have the date of the end and are quite calm about it. They give away furniture, settle quarrels, and make good neighbours.',
      fields: { goal: 'To be ready, and to have the washing-up done', leader: 'A retired astronomer who never calls it a revelation', methods: 'Door to door, with a chart', base: 'A borrowed school hall', members: 'Pensioners, a few physicists, more each month' },
      doc: `The date is nineteen months off. It came out of ordinary calculations. The astronomer sent them to three observatories, heard nothing, and then found that all three had cancelled their leases.

People join because the meetings are kind. A member who doubts is encouraged to check the arithmetic, and is given pencils. Only the inner group has been told of the second result, that a certain expensive action could prevent it. They are divided over whether to say so, because of what the action is.` + ask('What would it take to prevent the end?', 'Are they right?', 'Who bought the observatories\' silence?'),
    },
  },
  {
    id: 'colonists-union', category: 'Factions',
    node: {
      type: 'faction', name: 'Colonists\' union', art: { kind: 'emblem', variant: 'star', seed: 5808, color: '#7cae5a' }, tags: ['labour', 'politics'],
      summary: 'It was formed over a dispute about boots. It now speaks for eleven worlds and has not decided whether that makes it a government.',
      fields: { goal: 'Ownership of the ground they broke', leader: 'A committee, with one voice that carries', methods: 'Slowdowns, strikes, and maps drawn by the people who dug', base: 'A canteen', members: 'Drillers, nurses, cooks, a growing number of police' },
      doc: `The founding company supplied boots of one size. Four hundred drillers sat down in the snow until that changed, and they liked how it felt. The boot is on the flag.

Now the company has offered a real settlement: wages, clinics, seats on a board. It asks in return for the mineral rights, for ever, in a paragraph near the end. The voice that carries wants to accept. She is dying, wants to see one thing finished, and has told only the nurse.` + ask('What is under the ground that the paragraph covers?', 'Who takes over when the voice is gone?', 'What will the police members do on the first day of a strike?'),
    },
  },
  {
    id: 'pirate-clan', category: 'Factions',
    node: {
      type: 'faction', name: 'Pirate clan', art: { kind: 'emblem', variant: 'broken', seed: 5809, color: '#cf5a6e' }, tags: ['crime', 'raiders'],
      summary: 'Descendants of a crew that was abandoned by its navy and never paid. They still log every robbery against the wages owed.',
      fields: { goal: 'Four generations of back pay, with interest', leader: 'The paymaster', methods: 'Boarding, itemised receipts, no unnecessary deaths', base: 'A hollow comet that is never where it was', members: 'Born in, captured, or bored' },
      doc: `The ledger is real. It opens with 212 names and the sum the navy owed them on the day it wrote them off. Each prize is entered, valued fairly and subtracted. Victims receive a receipt that some have managed to claim against tax.

The paymaster has just worked out that the debt will be cleared within the year. She has not told the clan. Most of them have never thought about what comes after, and a few will not want the sum to come out.` + ask('What do they become when the debt is paid?', 'Why did the navy abandon the first crew?', 'Who inside the clan would falsify the ledger?'),
      children: [{ type: 'ship', name: 'Raider', art: { kind: 'ship', variant: 'frigate', seed: 5810, color: '#cf5a6e' }, summary: 'The original abandoned ship, or at least its nameplate and one door.', fields: { class: 'Frigate, much altered', crew: '60', owner: 'Disputed by a navy', armament: 'Grapples, two old guns, a clerk' } }],
    },
  },
]
