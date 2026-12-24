import type { Asset, AssetNode } from './types.ts'

const ask = (...q: string[]) => `\n\n## Open questions\n\n${q.map((x) => `- ${x}`).join('\n')}`
const glyph = (variant: string, seed: number, color: string) => ({ kind: 'glyph' as const, variant, seed, color })

/** Scenes laid out left to right, keyed s1, s2 and so on. */
const scenes = (seed: number, color: string, list: { name: string; summary: string; where: string; who: string; turn: string; doc: string }[]): AssetNode[] =>
  list.map((s, i) => ({
    key: `s${i + 1}`, type: 'scene', view: 'page', name: s.name, summary: s.summary, art: glyph('scene', seed + i, color),
    fields: { where: s.where, who: s.who, turn: s.turn }, doc: s.doc, x: i * 380, y: 0,
  }))
/** Each scene leads to the next; `why` says how, one entry per step. */
const chain = (why: string[]) => why.map((note, i) => ({ from: `s${i + 1}`, to: `s${i + 2}`, kind: 'causes', note }))

export const story: Asset[] = [
  {
    id: 'first-contact', category: 'Events and stories',
    node: {
      type: 'event', name: 'First contact', art: glyph('event', 8001, '#9b8be0'), tags: ['aliens', 'turning point'],
      summary: 'Two peoples met over a broken-down ore barge and a borrowed spanner. Both governments have since commissioned grander paintings.',
      fields: { cause: 'An engine failure in empty space', outcome: 'Trade, a shared sign language, and a dispute about the spanner', remembered: 'By one side as a rescue. By the other as a loan' },
      doc: `The barge crew had been adrift for nine days when a ship of no known design pulled alongside. Its people looked at the engine, went away, and came back with a tool that fitted. Nobody spoke. Somebody made tea and somebody else, bravely, drank it.

Diplomats arrived a month later and found that the two crews had already agreed on a border, prices for copper and the rules of a dice game. They declared the agreement void. Most of it is still in force.` + ask('What did each side misunderstand that day and never correct?', 'Why did the strangers carry a tool that fitted?', 'What happened to the person who drank the tea?'),
    },
  },
  {
    id: 'succession-war', category: 'Events and stories',
    node: {
      type: 'event', name: 'War of succession', art: glyph('event', 8002, '#d9a441'), tags: ['war', 'dynasty'],
      summary: 'Two siblings, one throne, eleven years. It ended when neither side could find anyone who remembered which heir had been the elder.',
      fields: { cause: 'Twins, and a midwife who gave two different statements', outcome: 'A third cousin on the throne, a generation missing', remembered: 'In song, where it lasts one summer and nobody is hungry' },
      doc: `For the first year it was polite. Officers on both sides had been at school together and returned each other's wounded. Then a relief convoy was burned, each side blamed the other, and the politeness went.

Whole provinces changed their allegiance by the month, usually according to who had the grain. The twins met once, in the sixth year, alone, for an hour. They came out having agreed on something. Both were overruled by their own staffs before supper.` + ask('Who burned the convoy?', 'What did the twins agree?', 'Which family in your world still will not sit beside which?'),
    },
  },
  {
    id: 'great-collapse', category: 'Events and stories',
    node: {
      type: 'event', name: 'The great collapse', art: glyph('event', 8003, '#8b8172'), tags: ['disaster', 'dark age'],
      summary: 'The network that linked every world failed in nine days. Nobody attacked it. A part had stopped being made.',
      fields: { cause: 'The last factory for one small valve closed as unprofitable', outcome: 'A billion dead of distance, and two centuries of silence', remembered: 'As a judgement, a plot or a war, depending on the planet' },
      doc: `Warnings had been filed. The valve lasted forty years, so the shortage took forty years to show, and by then the engineers who knew the design were buried on worlds nobody could reach.

Places that grew their own food became kingdoms. Places that did not became stories. For a long time the commonest object in any museum was a travel ticket.

Each region has its own culprit, and there have been wars over the matter. The memo closing the factory survives. It is one page long and quite reasonable.` + ask('Who has the memo now, and what is it worth to them?', 'What does your present-day world depend on that only one place makes?', 'Which place did well out of the silence?'),
    },
  },
  {
    id: 'treaty-signing', category: 'Events and stories',
    node: {
      type: 'event', name: 'Treaty signing', art: glyph('event', 8004, '#5fb8a6'), tags: ['peace', 'politics'],
      summary: 'The war ended at a folding table on a neutral ice moon, with nineteen signatures. There were twenty chairs.',
      fields: { cause: 'Both treasuries ran out in the same month', outcome: 'A border, prisoners exchanged, and a secret annex', remembered: 'As peace by those who were not living on the border' },
      doc: `The heating failed on the second day, which did more for the talks than any mediator. By the fourth, enemies were sharing blankets. The final text was dictated through chattering teeth, and a comma in Article 7 has been in court ever since.

The twentieth chair was for the delegate of a people whose land was being divided. They had been delayed at a checkpoint, with all their papers in order. The minutes say *absent*.` + ask('Who arranged the delay?', 'What is in the secret annex?', 'What has the twentieth people done about it?'),
    },
  },
  {
    id: 'plague', category: 'Events and stories',
    node: {
      type: 'event', name: 'The quiet plague', art: glyph('event', 8005, '#9cae5a'), tags: ['disease', 'disaster'],
      summary: 'It took language first. People lost their nouns, then their names, and most of them recovered everything except the names.',
      fields: { cause: 'A virus carried in a popular brand of tea, says one report', outcome: 'Four million dead, ninety million renamed', remembered: 'By a minute in which nobody speaks' },
      doc: `Quarantine cut families in half for three years. Ships were turned back at gunpoint by crews who knew the people aboard. On some worlds you can still find the doors that were painted white, and it is bad manners to ask.

The recovered chose new names from whatever lay near: Lamp, Harbour, Tuesday. Their children have kept them as surnames. A registry tries to match the renamed to their old lives. About a third of those it finds ask it to stop looking.` + ask('Where did it really begin?', 'What does somebody not want to be reminded of?', 'Could it return, and who is keeping a sample?'),
    },
  },
  {
    id: 'heist-story', category: 'Events and stories',
    node: {
      type: 'story', name: 'Heist', art: glyph('story', 8100, '#f0a35e'), tags: ['kit', 'crime', 'caper'],
      summary: 'A crew sets out to rob a vault that has never been opened. The plan is sound, and one of them has been here before.',
      fields: { question: 'What does each of them really want out of the vault?', lead: 'The planner, who has stopped sleeping', ending: 'They get in. The thing worth taking turns out to be a person, or a list of names' },
      doc: `Six scenes, ready to be moved to your own world. Choose the vault first: a bank moon, a palace, a sealed archive. The security around it should say something about what its owner fears.

A good heist tells the audience the plan only when the plan is about to fail. If it is going to work, let us watch without explanation.` + ask('What does the owner of the vault think is in it?', 'Who in the crew would be happier if it failed?', 'What does it cost to walk away in scene four?'),
      children: scenes(8101, '#f0a35e', [
        { name: 'The offer', summary: 'A stranger describes the planner\'s own unfinished plan back to them, with one correction.', where: 'A cheap eating house, closing time', who: 'The planner, the client', turn: 'The planner says no, and keeps the drawing', doc: `Start with the stranger already seated. The drawing on the table is in the planner's own hand, ten years old. They thought they had burned it.\n\nThe correction is in red ink, and it is right.` },
        { name: 'Four doors', summary: 'The planner recruits a crew, each at the worst possible moment of their day.', where: 'A courtroom, a hospital, a wedding, a roof', who: 'The planner, then the lockbreaker, the voice, the pilot and the cousin', turn: 'Everyone agrees, one of them too quickly', doc: `Keep each recruitment under a page. What a person asks for tells us who they are: money, a passport, a name cleared.\n\nThe one who agrees too quickly asks for nothing. The planner notices, and lets it go because time is short.` },
        { name: 'The walk-through', summary: 'They visit the vault as tourists. It is worse than the drawing, and somebody on the staff recognises the cousin.', where: 'The public gallery above the vault', who: 'The crew, a guide, a guard with a good memory', turn: 'They have nine days instead of thirty', doc: `Use the guide's patter to explain the security, cheerfully, to a group of schoolchildren.\n\nThe guard says nothing to the cousin. He only nods, as you would to a colleague.` },
        { name: 'The night before', summary: 'Tempers go. The lockbreaker has worked out who the client is and wants to stop.', where: 'A rented room with one window', who: 'The whole crew', turn: 'They vote. It is not unanimous, and they go anyway', doc: `Everyone should be partly right. The lockbreaker lays out the facts, and they are bad ones.\n\nEnd on small preparations: a boot being laced, a letter left where it will be found.` },
        { name: 'Inside', summary: 'The plan works for eleven minutes. Then the vault opens from the other side.', where: 'The vault', who: 'The crew, and whoever was inside', turn: 'The thing they came to steal asks to be taken', doc: `Let the first eleven minutes be a pleasure. Skill, silence, a small joke.\n\nThe door swings before the last lock is touched. There is a chair in there, a lamp and a kettle still warm.` },
        { name: 'Shares', summary: 'Safe, split up and unhappy, they learn what the client meant to do with it.', where: 'A departure hall', who: 'Whoever is left', turn: 'The planner redraws the plan, for giving it back', doc: `Money changes hands and nobody counts it. The news is on a screen that only the pilot is watching.\n\nFinish with the planner borrowing a pencil.` },
      ]),
      notes: [{ text: 'Which crew member is lying, and when does the reader find out? Ideally one scene before the crew does.', color: 'coral', x: 0, y: 440 }],
    },
    relations: chain(['The drawing makes refusal impossible', 'The crew needs to see it', 'Recognised, so they must hurry', 'The vote', 'They bring it out']),
  },
  {
    id: 'mutiny-story', category: 'Events and stories',
    node: {
      type: 'story', name: 'Mutiny', art: glyph('story', 8200, '#e0604c'), tags: ['kit', 'ship', 'moral'],
      summary: 'A good captain receives a bad order and means to obey it. The first officer has eleven days to decide what loyalty is.',
      fields: { question: 'When is it right to take the ship?', lead: 'The first officer', ending: 'The ship is taken, the order was not what it seemed, and somebody must answer for both' },
      doc: `The whole thing depends on the captain being admirable. If the reader would follow them, the mutiny costs something.

Keep the order sealed from the crew but not from the reader. Then the tension lies in watching people behave decently on wrong information. Eleven days is long enough for several of them to change their minds, and for one to change it back.` + ask('What precisely is the order?', 'Who on board would the first officer not be able to face afterwards?', 'What does the captain know and refuse to say?'),
      children: scenes(8201, '#e0604c', [
        { name: 'Sealed orders', summary: 'The captain opens an envelope at dinner, reads it twice, and asks for more soup.', where: 'The captain\'s table', who: 'The captain, the first officer, the surgeon', turn: 'A course is set that nobody can explain', doc: `Show how well the captain runs the ship before anything goes wrong. A joke lands, a junior officer is quietly helped.\n\nThen the envelope. The soup is the only sign.` },
        { name: 'The navigator\'s sum', summary: 'The navigator works out where they will be in eleven days, and what they are carrying that could be needed there.', where: 'The chart room, night watch', who: 'The navigator, the first officer', turn: 'The first officer knows the order without having read it', doc: `Do it with arithmetic: distance, fuel, the weight of what is in hold three.\n\nThe navigator never says it aloud. She turns the paper round so that it can be read.` },
        { name: 'A private word', summary: 'The first officer asks the captain directly. The captain answers honestly, and it does not help.', where: 'The captain\'s cabin', who: 'The captain, the first officer', turn: 'An old friendship ends in good manners', doc: `This is the heart of it. Give the captain the better argument. They have seen what happened the last time an order like this was refused.\n\nThe captain pours two drinks. Only one is finished.` },
        { name: 'Counting heads', summary: 'Names on a list, spoken in corridors. The cook turns out to be the one who matters.', where: 'Laundry, engine room, galley', who: 'The first officer, the crew', turn: 'There is no way to stop now, even for those who want to', doc: `Each conversation should recruit someone for a different reason, and at least one of the reasons should be ugly.\n\nSomebody is keeping a second list.` },
        { name: 'The bridge', summary: 'The mutiny takes four minutes. One shot is fired, by the last person anyone expected.', where: 'The bridge', who: 'Everybody', turn: 'The ship has changed hands and someone is dead', doc: `Go slowly. The captain sees it coming and corrects a cadet's posture on the way to being arrested.\n\nAfter the shot, a kettle goes on boiling in the next compartment, and nobody moves to take it off.` },
        { name: 'The second envelope', summary: 'In the captain\'s safe is another envelope, for the officer who relieves them.', where: 'The captain\'s cabin, now the first officer\'s', who: 'The first officer, alone, then the captain through a door', turn: 'The first officer learns what the order was meant to prevent', doc: `It is addressed by rank, and dated before they left port. Somebody expected this.\n\nEnd with the first officer at the captain's table, being asked for a course.` },
      ]),
      notes: [
        { text: 'Write the captain\'s defence speech at the trial, even if there is no trial in the story.', color: 'yellow', x: 0, y: 440 },
        { text: 'Who keeps the second list?', color: 'violet', x: 1140, y: 440 },
      ],
    },
    relations: chain(['The unexplained course', 'The sum demands an answer', 'The talk fails', 'Enough names', 'The safe is opened']),
  },
  {
    id: 'contact-mystery', category: 'Events and stories',
    node: {
      type: 'story', name: 'First contact mystery', art: glyph('story', 8300, '#7fa8f0'), tags: ['kit', 'mystery', 'aliens'],
      summary: 'An alien vessel parks above a small mining town and does nothing at all. Everyone sent to investigate becomes convinced of something different.',
      fields: { question: 'What did it come here for?', lead: 'A translator who was sent by mistake', ending: 'It came to return something, and the town must decide whether to admit that it is theirs' },
      doc: `The visitors stay strange throughout. The mystery is about the town, and the ship is the lamp held up to it.

Each investigator sees the ship through their own trade. The soldier sees a siege, the priest a test, the company a claim. Let every theory explain most of the facts, and let each of them be a little too convenient for the person who holds it.` + ask('What did the town do, and when?', 'What form does the returned thing take?', 'Who has known since the first night?'),
      children: scenes(8301, '#7fa8f0', [
        { name: 'Overhead', summary: 'On a working morning a ship appears over the pit. By noon the canteen has named it.', where: 'A mining town, first shift', who: 'Miners, a shift boss, a girl on a roof', turn: 'The town is no longer alone, and the drills are stopped', doc: `Begin with the shadow crossing a breakfast table. People are practical first: is it blocking the landing pad?\n\nThe girl on the roof waves. She will later insist that it waved back.` },
        { name: 'The wrong translator', summary: 'The expert they asked for is ill. They get a specialist in dead languages with one suitcase.', where: 'The landing pad, rain', who: 'The translator, the mayor, a colonel', turn: 'The translator notices that the mayor is not surprised', doc: `Three authorities greet the translator and each explains the situation differently.\n\nThe mayor carries the suitcase, and talks about the weather, and does not once look up.` },
        { name: 'Three theories', summary: 'Soldier, priest and company agent each make their case. Then the ship makes a sound, and all three claim it.', where: 'The town hall', who: 'The colonel, the priest, the agent, the translator', turn: 'The translator recognises the sound', doc: `It is a miners' lullaby, slowed down until it takes four hours. Nobody else in the room is from here, except the mayor, who leaves.\n\nLet the reader have a moment to work it out first.` },
        { name: 'The closed shaft', summary: 'The girl shows the translator a mine entrance that is on no map, with flowers left beside it.', where: 'Shaft nine', who: 'The translator, the girl', turn: 'We learn that people were left below, and that something else found them', doc: `The flowers are fresh and there are forty-four bunches. The door has been welded from the outside.\n\nUnder the weld are marks from tools that are not ours, and those were made from within.` },
        { name: 'What it brought', summary: 'The ship opens. The town comes out to see, and some of the older people fall to their knees.', where: 'The pit floor, dawn', who: 'The town, the visitors, the forty-four', turn: 'The town must say in public what it did', doc: `Keep the visitors at the edge of the light. The ones who matter are walking in front of them, and have not aged.\n\nThe mayor steps forward. Stop before the mayor speaks, or just after the first word.` },
      ]),
      notes: [{ text: 'Plant the lullaby in scene one, where nobody will notice it.', color: 'blue', x: 0, y: 440 }],
    },
    relations: chain(['The town calls for help', 'The mayor\'s manner', 'The lullaby', 'The door was opened once already']),
  },
]
