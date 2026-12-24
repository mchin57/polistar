import type { Asset } from './types.ts'

const ask = (...q: string[]) => `\n\n## Open questions\n\n${q.map((x) => `- ${x}`).join('\n')}`

export const planets: Asset[] = [
  {
    id: 'ocean-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Ocean world', art: { kind: 'planet', variant: 'ocean', seed: 1101 }, tags: ['water', 'habitable'],
      summary: 'One sea, ninety kilometres deep, with no land at all. Everything people own here either floats or is tied to something that does.',
      fields: {
        climate: 'Warm at the equator, with standing storms that keep to known tracks', gravity: '0.9 g', atmosphere: 'Breathable, salty, hard on electronics',
        day: '31 hours', population: '40 million on rafts and tethered towns', government: 'A council of raft captains, seated by tonnage', exports: 'Protein, deuterium, very good sailors',
      },
      doc: `Metal is the scarce thing. The seabed is under ice so dense that no drill has reached rock, so every bolt on the planet came down from orbit and will be fought over when its owner dies. Inheritance law fills more shelves than criminal law.

The towns drift. Two of them may be neighbours for a decade and then part for a century, and there is a word for a marriage made on those terms. Children learn currents before they learn letters.

The old rafts are sinking slowly under their own additions. Their councils know roughly when, and have stopped publishing the figure.` + ask('What lives far enough down that the fishing fleets pretend not to have heard it?', 'Who controls the metal coming from orbit, and what do they ask for it?', 'What happens to the people of a raft that finally goes under?'),
      children: [
        {
          type: 'settlement', name: 'Raft city', summary: 'Six hundred hulls lashed together over two centuries. The oldest ships are at the centre, and so are the oldest families.',
          fields: { population: '210,000', government: 'The captain of the first hull, by inheritance', trade: 'Fish farming, rope, repair' }, tags: ['city'],
          doc: `Rank is measured by how little your floor moves. At the rim, tables have raised edges and babies sleep in slings. In the centre, a glass of water stands still, and visitors are offered one on arrival so they notice.` + ask('What would make the rim cut its own moorings?', 'Which hull at the centre is locked, and who holds the key?'),
        },
        {
          type: 'location', name: 'Listening shaft', summary: 'A cable eleven kilometres long with a microphone at the end. It is staffed by four people who no longer take leave.',
          fields: { kind: 'Research post', owner: 'The university, on paper', mood: 'Patient, damp, sleepless' },
        },
      ],
    },
  },
  {
    id: 'temperate-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Garden world', art: { kind: 'planet', variant: 'terran', seed: 1202 }, tags: ['habitable', 'rich'],
      summary: 'The planet every brochure shows: green hills, mild seas, air you can breathe on arrival. The waiting list to live here is ninety years long.',
      fields: {
        climate: 'Temperate, with four seasons and a rain schedule people complain about', gravity: '1.0 g', atmosphere: 'Breathable', day: '24.6 hours',
        population: '3 billion residents, 200 million on work permits', government: 'An elected assembly that only residents may vote for', exports: 'Food, universities, envy',
      },
      doc: `Everything that grows here was chosen. A founding committee drew up the list of permitted species, and an office still enforces it, down to the beetles. Walk far enough from a road and the forest turns out to be planted in rows.

Permit workers arrive by the million to do the pruning, the cooking and the nursing. A permit lasts eleven years, one year short of the term that would bring the right to stay. Many have children born here, who hold a permit too.

In the last few summers a weed has appeared that is on nobody's list.` + ask('What was here before the committee, and who removed it?', 'Who gets moved up the waiting list, and what did they trade for it?', 'Where did the weed come from?'),
      children: [
        {
          type: 'settlement', name: 'Permit town', summary: 'Neat terraces beside the port, housing workers for a stay the law insists is temporary. Some families are on their fourth generation of temporary.',
          fields: { population: '1.4 million', government: 'The Labour Office', trade: 'Farm work, kitchens, care homes' },
        },
        {
          type: 'moon', name: 'Quarantine moon', art: { kind: 'planet', variant: 'moon', seed: 1203 }, summary: 'Every arrival waits here for thirty days. Some have been waiting for six years.',
          fields: { climate: 'Grey dust, domes, a very good view of the planet', gravity: '0.15 g', use: 'Medical inspection and quiet refusal' },
        },
      ],
    },
  },
  {
    id: 'desert-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Desert world', art: { kind: 'planet', variant: 'desert', seed: 1303 }, tags: ['dry', 'frontier'],
      summary: 'A dry planet that used to have seas. The towns stand on the old harbours because that is where the last groundwater is.',
      fields: {
        climate: 'Cold mornings, lethal noons, dust for a month each spring', gravity: '0.8 g', atmosphere: 'Thin but breathable with practice', day: '22 hours',
        population: '9 million, almost all along the former coast', government: 'Well boards, one per town', exports: 'Salt, lithium, glass',
      },
      doc: `Lighthouses still stand along cliffs that look out over nothing. People keep them lit. Ask why and you will hear that it helps the trucks, which is true, and that it would be bad luck to stop, which is the real answer.

Each town drinks from its own aquifer and measures it with a rope on the first day of the year. The reading is announced in the square. A bad year means someone must leave, and the custom for choosing is older than the settlement's own records.

Offworld engineers have offered to bring the sea back. The salt flats would drown, along with the only industry.` + ask('Where did the water go, and did anyone take it?', 'How does a town choose who leaves?', 'Who would profit if the sea returned?'),
      children: [
        {
          type: 'settlement', name: 'Harbour town', summary: 'Piers, cranes and a customs house, two hundred metres above a plain of salt. The bars are named after ships nobody has seen.',
          fields: { population: '64,000', government: 'The well board, seven seats', trade: 'Salt cutting, truck repair' },
        },
        {
          type: 'location', name: 'Stranded fleet', summary: 'Forty hulls lying on their sides in the salt, bleached and picked over. One of them is too new to belong there.',
          fields: { kind: 'Ship graveyard', owner: 'Whoever is camping in it', mood: 'Bright, silent, watched' },
        },
      ],
    },
  },
  {
    id: 'ice-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Ice world', art: { kind: 'planet', variant: 'ice', seed: 1404 }, tags: ['cold', 'mining'],
      summary: 'Frozen to the equator, warm underneath. The cities hang from the underside of the ice, roof down, over a black ocean.',
      fields: {
        climate: 'Minus eighty on top; four degrees below, always', gravity: '0.7 g', atmosphere: 'Too thin outside, stale inside', day: '40 hours, though nobody below can tell',
        population: '12 million', government: 'The Heat Office', exports: 'Clean water, rare isotopes, cold storage for things others want kept',
      },
      doc: `Heat is money here in the plain sense. Wages are paid in kilowatt hours, and a rich man's house drips. Visitors keep their coats on and are thought modest for it.

The Heat Office sets the melt limit: how much warmth the whole population may release before the ceiling thins. Every new child, furnace and stove counts against it. Couples apply. Smugglers sell unregistered heaters, and one bad winter of those brought down a district of nine thousand.

The vaults are the other business. Governments pay well to store seeds, bodies and documents at a temperature that needs no power.` + ask('What is in the vault that has been paid for by a state that no longer exists?', 'Is the melt limit honest?', 'What do people here imagine the sky is like?'),
      children: [
        {
          type: 'settlement', name: 'Hanging city', summary: 'Towers built downwards from the ice, lit from inside. The poorest live lowest, where the walls touch the water.',
          fields: { population: '2.2 million', government: 'The Heat Office', trade: 'Isotope refining, vault keeping' },
        },
      ],
    },
  },
  {
    id: 'lava-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Lava world', art: { kind: 'planet', variant: 'lava', seed: 1505 }, tags: ['hot', 'industry'],
      summary: 'A young planet that has not finished setting. Foundry platforms walk ahead of the flows on legs forty metres tall.',
      fields: {
        climate: 'Glowing seas, ash rain, a crust that lasts a few weeks', gravity: '1.3 g', atmosphere: 'Sulphur and heat; suits only', day: '15 hours',
        population: '300,000 on contract', government: 'The foundry company', exports: 'Heavy metals, hull plate, burn specialists',
      },
      doc: `Nothing here can be left where it is. The platforms move every nine days on average, following survey crews who drive ahead on foot-thick tyres and paint the safe ground white. Survey crews are paid triple and buried in absentia.

Contracts run for five years. Most workers sign a second one, because the metal dust in their lungs is treated free on the planet and at ruinous cost anywhere else. The company calls this a retention benefit.

One platform stopped walking two years ago. It still reports normal output each morning.` + ask('Why has nobody been sent to look at the stopped platform?', 'Who buys the hull plate, and what are they building?', 'What would a strike look like on ground that melts?'),
    },
  },
  {
    id: 'jungle-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Jungle world', art: { kind: 'planet', variant: 'jungle', seed: 1606 }, tags: ['life', 'medicine'],
      summary: 'Forest from pole to pole, growing so fast that a cleared road closes in a week. Half the medicines in known space were first found in its bark.',
      fields: {
        climate: 'Hot, wet, loud at night', gravity: '1.1 g', atmosphere: 'Rich in oxygen; open flames are a crime', day: '19 hours',
        population: '6 million, plus prospectors who do not register', government: 'Licensing bureau in orbit, village elders below', exports: 'Drug precursors, dyes, timber that grows back crooked',
      },
      doc: `The canopy is the ground floor of everything. Houses are grown by training living branches over twenty years, and a family that moves away leaves a house that goes on growing without them.

Because the air burns so easily, there are no engines below the treetops and no guns that use powder. Prospectors hire local guides, who are polite, expensive, and careful about which valleys they say are dull.

Trees across the planet flower on the same night. The botanists have three theories about how the signal travels. The villagers find the question odd, since it is obvious that someone tells them.` + ask('What is in the dull valleys?', 'Do the villages own what is found in their trees, and who decided?', 'What happens on the night of the flowering?'),
      children: [
        {
          type: 'settlement', name: 'Canopy village', summary: 'Two hundred houses trained out of living trees. The eldest house has forty rooms and one occupant.',
          fields: { population: '900', government: 'Elders, by consensus and stamina', trade: 'Guiding, bark, dyes' },
        },
        { type: 'location', name: 'Dull valley', summary: 'Every guide says there is nothing here. They all use the same words.', fields: { kind: 'Uncharted ground', owner: 'Nobody will say', mood: 'Too quiet' } },
      ],
    },
  },
  {
    id: 'gas-giant', category: 'Planets',
    node: {
      type: 'planet', name: 'Gas giant', art: { kind: 'planet', variant: 'gas', seed: 1707 }, tags: ['fuel'],
      summary: 'A banded giant with no surface to stand on. Balloon refineries ride its calm layer and sell fuel to everyone, including both sides of a war.',
      fields: {
        climate: 'Winds of 600 km/h that stay politely in their lanes', gravity: '1.6 g at refinery depth', atmosphere: 'Hydrogen and helium', day: '10 hours',
        population: '80,000 aloft', government: 'A fuel cooperative that is neutral by charter', exports: 'Ship fuel, helium, credit',
      },
      doc: `Neutrality is a business plan. The cooperative fuels any ship that pays and has published the same price list for a hundred and forty years. Warships tie up at neighbouring booms and their crews share a canteen with the knives removed.

People born here have never stood on anything solid. They sleep badly on planets and describe the ground as "stuck". Falling is the one death nobody jokes about, since a dropped tool is still falling when its owner retires.

Lately the deep probes have stopped being crushed at the depth where they should be.` + ask('Who would gain most by ending the neutrality?', 'What is holding the probes up?', 'How does the cooperative punish someone without a prison or a ground to exile them to?'),
      children: [
        {
          type: 'station', name: 'Balloon refinery', art: { kind: 'station', variant: 'platform', seed: 1708, color: '#c9a56b' }, summary: 'A tank farm slung under forty gasbags. It has never landed because there is nowhere to land.',
          fields: { purpose: 'Refining fuel', owner: 'The cooperative', population: '5,200, and ships in dock' },
        },
        { type: 'moon', name: 'Shepherd moon', art: { kind: 'planet', variant: 'moon', seed: 1709 }, summary: 'A small dark moon where the cooperative keeps its money and its graves.', fields: { climate: 'Bare rock, tidal quakes', gravity: '0.08 g', use: 'Bank vaults, cemetery' } },
      ],
    },
  },
  {
    id: 'ringed-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Ringed world', art: { kind: 'planet', variant: 'ringed', seed: 1808 }, tags: ['pilgrims', 'beauty'],
      summary: 'A pale planet whose rings light the night almost to day. Eleven faiths hold it sacred and agree on nothing except the ban on mining the rings.',
      fields: {
        climate: 'Cool, clear, with a long winter in the ring shadow', gravity: '0.95 g', atmosphere: 'Breathable', day: '27 hours',
        population: '70 million, doubled in pilgrim season', government: 'A concordat of temples', exports: 'Relics, printing, hotel beds',
      },
      doc: `For four months the rings stand between the planet and its sun, and a band of the northern hemisphere goes dark. Temples in the shadow compete for that season. Farmers there have a harder view of it.

The rings are the remains of a moon that broke within the span of human settlement in the region. Several scriptures claim the credit. The concordat has forbidden dating the ice, to spare everyone an argument.

A family of ring pilots still flies the inner edge, clearing stones that would otherwise fall. They are unpaid, tolerated, and technically blaspheming every day of the week.` + ask('What broke the moon?', 'What do the ring pilots find that they do not report?', 'Which temple would be ruined by the true date?'),
    },
  },
  {
    id: 'city-world', category: 'Planets',
    node: {
      type: 'planet', name: 'City world', art: { kind: 'planet', variant: 'city', seed: 1909 }, tags: ['urban', 'capital'],
      summary: 'Built over from coast to coast, then built over again. The planet grows no food and would starve in sixteen days.',
      fields: {
        climate: 'Indoor, mostly. Outside is warm rain from the cooling towers', gravity: '1.0 g', atmosphere: 'Filtered above level 30, recycled below', day: '24 hours, lights on',
        population: '88 billion, by the last honest count', government: 'Nine hundred district halls that pretend to answer to one', exports: 'Law, loans, fashion, instructions',
      },
      doc: `Sixteen days is the number that matters. Grain ships arrive every four minutes, and the port authority is the real government whatever the flags say. In the last blockade, day nine was the day the lifts stopped.

Addresses give a level before a street. Sunlight is deeded property, traded in minutes per day, and a wedding present for those who can afford it. Below level 30 people keep time by the freight trains.

At the bottom there is still soil. A trust owns two hectares of it, fenced and floodlit, and school groups are brought to look.` + ask('Who lives below the lowest level on the map?', 'Which district would let the others starve first?', 'What is the trust growing in those two hectares?'),
      children: [
        {
          type: 'location', name: 'Grain port', summary: 'A hole in the city eleven kilometres wide where the food comes down. It has its own police and its own idea of the law.',
          fields: { kind: 'Spaceport', owner: 'The port authority', mood: 'Loud, dusty, untouchable' },
        },
        {
          type: 'settlement', name: 'Lower district', summary: 'Forty levels without a window. Rents are cheap, the music is good, and the air bill comes separately.',
          fields: { population: '300 million', government: 'A district hall nobody can find', trade: 'Repair, cooking, forgery' },
        },
      ],
    },
  },
  {
    id: 'toxic-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Toxic world', art: { kind: 'planet', variant: 'toxic', seed: 2010 }, tags: ['poison', 'exile'],
      summary: 'Yellow cloud, acid rain, and a native ecology that thrives on both. The settlers have begun to change so they can go outside.',
      fields: {
        climate: 'Acid drizzle, warm fog, very little wind', gravity: '1.05 g', atmosphere: 'Chlorine compounds; four breaths is the usual figure', day: '29 hours',
        population: '1.1 million, in two kinds', government: 'Dome council; the outsiders send an observer', exports: 'Industrial enzymes, filters',
      },
      doc: `The first adapted children were an emergency measure after a dome failed. They have grey lips, a second eyelid, and lungs that find clean air painful. They were meant to be a repair crew. There are now ninety thousand of them, with towns of their own in the fog.

Parents inside the domes can see their adapted children through glass and talk by wire. Holding them takes a suit on one side or the other.

The council still calls the programme temporary. The outsiders have stopped sending their observer.` + ask('Can the change be reversed, and has anyone asked for that?', 'Who has a right to the planet now?', 'What do the outsiders eat that the domes would pay for?'),
    },
  },
  {
    id: 'barren-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Barren world', art: { kind: 'planet', variant: 'barren', seed: 2111 }, tags: ['empty', 'legal trouble'],
      summary: 'Airless rock with nothing worth digging for. Eight governments claim it, and one family lives there to keep a ninth claim alive.',
      fields: {
        climate: 'None. Sunlight on one side, stars on the other', gravity: '0.4 g', atmosphere: 'None', day: '900 hours',
        population: '7', government: 'Disputed', exports: 'Lawsuits',
      },
      doc: `Under the settlement treaty a claim lapses if nobody sleeps on the ground for a year and a day. The family has slept here for four generations, paid by a law firm whose client is confidential.

They have a dome, goats, and a cemetery with a carefully surveyed boundary. Twice a year inspectors arrive to count them. The children are good at chess and frightened of rain, which they know from films.

The rock lies near nothing now. On the old charts, a shipping lane ran straight past it, and it could again.` + ask('Who is the client?', 'What will the eldest daughter do when it is her turn to stay?', 'What did the surveyors leave out of the mineral report?'),
      children: [
        { type: 'location', name: 'Claim house', summary: 'A patched dome with goats, a chess set and a wall of framed court rulings.', fields: { kind: 'Homestead', owner: 'A law firm, in trust', mood: 'Snug, stubborn' } },
      ],
    },
  },
  {
    id: 'storm-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Storm world', art: { kind: 'planet', variant: 'storm', seed: 2212 }, tags: ['weather', 'power'],
      summary: 'One hurricane has circled this planet for as long as records go back. The people farm its lightning and move out of its way.',
      fields: {
        climate: 'Eleven calm weeks, then six days of the wall', gravity: '1.2 g', atmosphere: 'Breathable, tastes of metal', day: '18 hours',
        population: '4 million in burrow towns', government: 'The forecasters', exports: 'Charged cells, batteries, meteorologists',
      },
      doc: `The storm has a name in every dialect and all of them are feminine, respectful and slightly rude. It returns every eighty-three days. Between passes people farm, marry and repair. When the horns sound they carry the seed stock down first and the sick second, and the order is a matter of long bitterness.

Masts on the ridges catch enough charge in six days to run the towns for a season, with a surplus to sell. Forecasters rule because they decide when the horns sound. An early call costs a harvest. A late one is remembered on the monument.

The last three passes have come a day sooner than the one before.` + ask('What is shortening the cycle?', 'Has a forecaster ever lied, and for whom?', 'What survives on the surface during the wall?'),
    },
  },
  {
    id: 'twilight-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Twilight world', art: { kind: 'planet', variant: 'tidal', seed: 2313 }, tags: ['tidally locked'],
      summary: 'One face burns, the other freezes, and a strip of permanent sunset runs between them. All the cities are in the strip and all of them are long and thin.',
      fields: {
        climate: 'Steady cold wind along the ground from the dark side, hot wind back overhead', gravity: '0.85 g', atmosphere: 'Breathable in the strip', day: 'None. The sun does not move',
        population: '600 million', government: 'Two states, east strip and west strip', exports: 'Wind power, glassware, clocks',
      },
      doc: `With no day to share, each town keeps its own hours. A traveller of forty kilometres can miss lunch twice. Bells matter, clockmakers are licensed, and wars have been fought over whose noon the railway should use.

Light has a direction, so everything does. Bedrooms face the dark. Courts face the sun, so the accused must squint. "Going nightward" is the usual phrase for dying, and for leaving your spouse.

Both states send expeditions onto the ice for buried water. The two sets of maps disagree about what else is there, and each side has noticed.` + ask('Which map is wrong on purpose?', 'Who chooses to live out on the hot side?', 'What would a sunrise mean to these people if one came?'),
      children: [
        {
          type: 'settlement', name: 'Terminator city', summary: 'Three hundred kilometres long, two wide, with one railway and eleven official noons.',
          fields: { population: '31 million', government: 'The Bell Commission', trade: 'Wind turbines, clocks, transit' },
        },
        { type: 'location', name: 'Nightward camp', summary: 'The last heated hut before the ice. Expeditions sign the book going out, and the book has gaps.', fields: { kind: 'Expedition base', owner: 'Shared, by an awkward treaty', mood: 'Cold, companionable, uneasy' } },
      ],
    },
  },
  {
    id: 'crystal-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Crystal world', art: { kind: 'planet', variant: 'crystal', seed: 2414 }, tags: ['strange', 'memory'],
      summary: 'Mineral forests that ring when touched and keep the sound for years. Speak near them and someone may hear you decades later.',
      fields: {
        climate: 'Dry, still, painfully bright at noon', gravity: '0.6 g', atmosphere: 'Breathable, with a dust that scars the lungs', day: '35 hours',
        population: '20,000, sworn to quiet', government: 'The listeners', exports: 'Recording crystal, optical parts, testimony',
      },
      doc: `Everything said here is kept. The crystals take up vibration and give it back when the temperature swings, scrambled, out of order, sometimes startlingly clear. The residents speak with their hands and wear felt shoes.

Courts from other worlds send witnesses to give evidence in a certain canyon, since a crystal cannot be bribed. It can be talked over, though, and there is a trade in people who come at night and shout.

The oldest layers hold voices from before any landing. The listeners have a transcript. They have not said how long it is.` + ask('Who was speaking before the first landing?', 'What did someone say here that they would kill to erase?', 'What does the transcript ask for?'),
    },
  },
  {
    id: 'shattered-world', category: 'Planets',
    node: {
      type: 'planet', name: 'Shattered world', art: { kind: 'planet', variant: 'shattered', seed: 2515 }, tags: ['ruin', 'salvage'],
      summary: 'A planet broken into nine large pieces and a great many small ones, all still travelling together. Several of the pieces have air, and tenants.',
      fields: {
        climate: 'Pocket atmospheres over the larger pieces, vacuum between', gravity: 'Anywhere from 0.3 g to none, sometimes in one street', atmosphere: 'Held in by machines nobody built recently', day: 'Depends on your piece',
        population: '250,000', government: 'Piece by piece', exports: 'Core metals, relics, ferrymen',
      },
      doc: `The core metals that took half a billion years to sink are lying about in the open, which explains why anyone came. The breathable pockets explain why they stayed, and those have no explanation. Under every inhabited piece sits a humming black casing that keeps the air down.

Rope ferries run between the pieces. When two pieces drift close, the towns facing each other hold a fair on the ropes, and engagements follow.

Survivors' descendants live among the salvagers and are easily told apart: they will not sell anything from the ninth piece.` + ask('Was it an accident, an attack or a decision?', 'Who maintains the casings?', 'What is on the ninth piece?'),
      children: [
        { type: 'settlement', name: 'Ropeway town', summary: 'Built on the broken edge of a continent, with streets that carry on into the void as bridges.', fields: { population: '38,000', government: 'The ferrymen', trade: 'Crossings, salvage, fairs' } },
        { type: 'location', name: 'Ninth piece', summary: 'A slab the size of a province, dark, with one lit window that telescopes can find on a good night.', fields: { kind: 'Forbidden ground', owner: 'The descendants', mood: 'Grieving, guarded' } },
      ],
    },
  },
  {
    id: 'lone-moon', category: 'Planets',
    node: {
      type: 'moon', name: 'Prison moon', art: { kind: 'planet', variant: 'moon', seed: 2616 }, tags: ['prison', 'isolated'],
      summary: 'A grey moon with no walls and no guards, where the sentence is the distance. Supplies land once a month at a site the prisoners must reach on foot.',
      fields: { climate: 'Dust plains and lava tubes; everyone lives in the tubes', gravity: '0.2 g', use: 'Life sentences, passed by three different governments', population: '14,000' },
      doc: `The governments that share the moon agreed to send prisoners and never agreed on who would run it. So the prisoners do. There are courts, a currency based on air filters, and a school, since children have been born here who were never sentenced to anything.

The monthly drop is fair by local standards. A truce holds from the moment the parachutes open until the last crate is counted, and breaking it is the only crime punished by being put outside.

By treaty nobody may leave. The children have found a lawyer.` + ask('Who is here who should not be?', 'Which of the three governments would like the moon forgotten?', 'What are the prisoners building in the deepest tube?'),
      children: [
        { type: 'settlement', name: 'Tube town', summary: 'Three kilometres of lava tunnel, sealed with plastic and stubbornness. The school is at the warm end.', fields: { population: '6,000', government: 'An elected bench of murderers and accountants', trade: 'Air filters, hydroponics, appeals' } },
      ],
    },
  },
]
