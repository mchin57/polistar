/**
 * A small original setting that shows what the app can do. It holds exactly two
 * deliberate contradictions, for the "Loose ends" view to find:
 *   1. Admiral Tarn was born after the blockade she is said to have fought in.
 *   2. The Regency and the League are allied and at war, with no years given.
 */
import type { LooseOp } from '../ops.ts'
import type { Art, EntityView, NoteColor, Status } from '../types.ts'

export const EXAMPLE_NAME = 'The Tessaly Drift (example)'

interface Thing {
  type: string; name: string; summary: string; status: Status; x: number; y: number
  art?: Art; view?: EntityView; fields?: Record<string, string>; tags?: string[]; doc?: string; start?: number; end?: number
}

const thing = (ref: string, parentId: string, t: Thing): LooseOp => ({ op: 'entity.create', ref, parentId, ...t })
const note = (boardId: string, x: number, y: number, text: string, color: NoteColor = 'yellow', w = 190, h = 150): LooseOp =>
  ({ op: 'item.create', boardId, item: { kind: 'note', x, y, w, h, text, color } })
const frame = (x: number, y: number, w: number, h: number, text: string, color: NoteColor): LooseOp =>
  ({ op: 'item.create', boardId: 'root', item: { kind: 'frame', x, y, w, h, text, color } })
const shortcut = (boardId: string, entityId: string, x: number, y: number, view: EntityView = 'token'): LooseOp =>
  ({ op: 'item.create', boardId, item: { kind: 'entity', entityId, x, y, view } })
const rel = (from: string, kind: string, to: string, text = '', years: { start?: number; end?: number } = {}): LooseOp =>
  ({ op: 'relation.create', from: '$' + from, to: '$' + to, kind, note: text, ...years })

export function exampleOps(): LooseOp[] {
  return [
    // ---------- the world itself ----------
    {
      op: 'world.update',
      calendar: {
        suffix: 'TR', now: 412,
      },
    },
    {
      op: 'entity.update', id: 'root',
      patch: {
        summary: 'Ships cross this cluster by riding a current. Sixty-one years ago the current moved, and a world was left behind.',
        art: { kind: 'galaxy', variant: 'spiral', seed: 412 },
        fields: { premise: 'What if the only road between the stars could be stolen?', tone: 'Salt air, long grudges, small lamps', hardness: 'Soft at the centre, strict at the edges: one impossible thing, with rules' },
      },
    },
    {
      op: 'doc.set', id: 'root',
      markdown: `Everything here depends on [the Drift](world:$drift), a slow river of dark matter that carries ships between stars in days. Off the current, the same trip takes a lifetime. So the map of this place is a map of the river, and whoever stands beside it grows rich.

In 351 the river moved. [Vey](world:$vey) had been its busiest harbour, and woke to find itself eleven light years from the nearest traffic. [Marrow](world:$marrow), until then a rock with a pump on it, woke up on the main road.

Two powers have grown around that night. [The Orsolan Regency](world:$regency) lost its best province and says the cause was natural. [The Marrow League](world:$league) gained everything and says the same, rather quickly.

Now it is 412, and at Vey someone has lit a lamp.

## Where to go next

- Open [Vey](world:$vey) and keep opening things until you are standing in a room.
- Read [The Lamplighter's Debt](world:$story) on its board, left to right.
- Look at the timeline, then at what the timeline does not explain.

## Rules of the river

1. Nothing outruns the current, messages included.
2. Lightships mark its edge. Everyone agrees that this is all they do.
3. Going against it is possible, slow, and bad for the teeth.`,
    },

    // ---------- the map ----------
    frame(0, 0, 640, 460, 'Regency waters', 'coral'),
    frame(960, 0, 660, 460, 'The League shoals', 'blue'),
    frame(0, 540, 640, 330, 'Off the current', 'white'),

    thing('regency', 'root', {
      type: 'empire', name: 'The Orsolan Regency', status: 'canon', x: 40, y: 70, start: 141, tags: ['power'],
      art: { kind: 'emblem', variant: 'crown', seed: 141, color: '#d9694f' },
      summary: 'An old, courteous state that has been keeping a throne warm for 271 years. It keeps the lightships and has never quite said how they work.',
      fields: {
        government: 'A regent for life, on behalf of a monarch who has not been found', ruler: 'Regent Aurel Sabine, the eleventh', capital: 'Orsola', territory: '14 systems; it was 22 before the river moved',
        ideology: 'We are only looking after it', strength: 'The lightships, and officers who read', weakness: 'One sealed file from the year 351',
      },
      doc: `The founders could not agree on a king, so they agreed on a caretaker. The search for a rightful monarch is still funded. It has a staff of six and a very good library, and it reports each spring that enquiries continue.

This has given the state its manners. Regency officials apologise when they arrest you. Taxes are called *contributions toward the interval*. Nobody is ever refused; matters are deferred, and some of the deferrals are older than the cities they concern.

Beneath the politeness is a fact everyone steps around. The [lightships](world:$constancy) are older than the state, and only the Admiralty may service them. When the river moved, eight systems were lost in a night, and the inquiry sat for one afternoon.

[Admiral Tarn](world:$tarn) has asked to see its papers. She was told, with great regret, that the clerk had gone home. That was in March.`,
    }),
    thing('orsola', 'root', {
      type: 'system', name: 'Orsola', status: 'canon', x: 400, y: 80, art: { kind: 'system', seed: 1411 }, tags: ['regency'],
      summary: 'The Regency\'s capital: canals, bells, and a palace with the dust sheets still on.',
      fields: { star: 'Yellow dwarf', control: 'The Regency', population: '3 billion', access: 'On the current, two days below Corrow' },
      doc: `Orsola is built for a coronation. The avenue is wide enough, the balcony faces the right way, and every child has practised the cheer. Its hotels keep one room each in readiness for the monarch, and use it for storing chairs.

People who live here are fond of the emptiness at the centre. A visitor from the League once asked who was really in charge. The answer, given kindly, was that it would be rude to check.

The one place nobody jokes is the Office of Enquiries, where six clerks are still looking for the heir. They receive about forty claimants a year, and they are kind to all of them.`,
    }),
    note('root', 41, 322, 'The throne is empty. Is there an heir at all, or has the search always been the point?', 'coral', 240, 112),

    thing('drift', 'root', {
      type: 'phenomenon', name: 'The Drift', status: 'canon', x: 736, y: 140, art: { kind: 'nebula', seed: 77, color: '#6fc7d8' }, tags: ['travel'],
      summary: 'A river of dark matter that carries ships between stars. It has banks, shallows and moods, and nobody knows where it rises.',
      fields: { nature: 'A current, about a light hour wide', effect: 'Eleven light years in four days, if you stay in the middle', explanation: 'Natural, says the Regency. Alive, say the pilots. The Sill find the question childish' },
      doc: `Pilots enter it through the slack water at the edge, cut their engines, and wait to be taken. The first tug is gentle. Glasses slide a finger's width along the table, and old hands lift theirs without looking.

It cannot be seen. What shows on a pilot's board is the shadow it casts on everything else, which is why the edge has to be marked. Hence the lightships: thirty-one of them, each with a lamp and a keeper, strung along the banks since the first century.

Crews leave something over the side on their first trip. A button will do. The story is that the river likes to know who is travelling.

Its course held steady for three hundred and fifty years. Then came [the Shift](world:$shift), and since then nobody has bought a house without asking about the water.`,
    }),

    thing('league', 'root', {
      type: 'empire', name: 'The Marrow League', status: 'canon', x: 1340, y: 70, start: 353, tags: ['power'],
      art: { kind: 'emblem', variant: 'hex', seed: 353, color: '#4f9fc4' },
      summary: 'Nineteen boom towns with one bank account. They got rich in a single night and have been waiting ever since for someone to ask for it back.',
      fields: {
        government: 'A table of nineteen dockmasters, votes weighted by tonnage', ruler: 'Whoever chairs the table; at present Oda Brandt', capital: 'Marrow', territory: '9 systems and every mooring between them',
        ideology: 'We were here when it came', strength: 'Money, tugs, no illusions', weakness: 'The river could move again',
      },
      doc: `Before 351 the people of the shoals pumped water for passing ships and were known, when they were known, for their bad teeth. Then the current swung across them. Within two years there were nineteen ports, a treaty between them, and an opera house with a crane in it.

The League is generous, noisy and insomniac. It keeps enough cash for five years without traffic. Schoolchildren hold a drill once a term in which the river leaves, and they practise turning off the lights and counting the food.

A dockmaster will tell you that luck is a kind of work. After the third drink the same dockmaster may tell you about Vey, and ask whether you think anyone there is still alive, and then change the subject before you answer.

It hires pilots from [the Quiet Chart](world:$chart) at whatever price they name.`,
    }),
    thing('marrow', 'root', {
      type: 'system', name: 'Marrow', status: 'canon', x: 1010, y: 80, art: { kind: 'system', seed: 3531 }, tags: ['league'],
      summary: 'Once a pumping station, now the busiest harbour on the river. The original pump is in a glass case and still leaks.',
      fields: { star: 'Orange dwarf', control: 'The League', population: '31 million, 3 in 4 born elsewhere', access: 'Midstream. You would have to try to miss it' },
      doc: `Everything in Marrow is sixty years old or being knocked down. The streets were laid out by whoever parked there first. There is a street of tailors, a street of notaries, and a street that sells only rope and wedding cakes, and nobody remembers why.

If the river left, thirty-one million people would have air for good and food for five years. The figure is posted at the tram stops. It is meant to be reassuring.

On the anniversary the old pump is switched on for one minute, and the whole harbour stops to listen to it.`,
    }),
    thing('corrow', 'root', {
      type: 'system', name: 'Corrow', status: 'draft', x: 1170, y: 272, art: { kind: 'system', seed: 377 }, tags: ['border'],
      summary: 'An ice system with the only yard that can build a lightship. Both powers fought over it and neither will say what the yard is making now.',
      fields: { star: 'White dwarf', control: 'Shared, by treaty; watched by both', population: '400,000', access: 'At the river\'s narrowest bend' },
      doc: `The yard sits inside a hollowed comet, for the cold. It was besieged for three years, and the families here still divide by what they ate: glue people and candle people. They do not intermarry much.

Since the treaty the yard has had two sets of inspectors, who dislike each other so heartily that they have missed the same thing. Thirty-one lightships are on the register. The yard has delivered thirty-two lamps, and the last of them left aboard the [Patient Margin](world:$margin).`,
    }),

    thing('vey', 'root', {
      type: 'system', name: 'Vey', status: 'canon', x: 60, y: 620, art: { kind: 'system', seed: 351 }, tags: ['stranded', 'start here'],
      summary: 'The harbour the river left. Forty million people, eleven light years from the nearest traffic, sixty-one years without a letter.',
      fields: { star: 'Amber dwarf', control: 'Itself, for want of anybody else', population: '40 million, once 90', access: 'None since 351' },
      doc: `On the last ordinary evening there were six hundred ships at anchor here. By morning the slack water was gone and the engines had nothing to push against. Some crews set off anyway under ordinary power. The fastest of them will reach [Corrow](world:$corrow) in about two hundred years.

The rest came down to [Ashmere](world:$ashmere) and were found beds.

There was a bad decade. People do not describe it, but they will tell you what they grew afterwards. Vey learned to make its own needles, glass and medicine, in that order, and is quietly vain about the needles.

What it never did was take down the harbour signs. The timetable for the spring of 351 is still up in the ticket hall. It is repainted each year, with the same times, by a rota.`,
    }),
    note('root', 240, 620, 'START HERE. Double-click Vey, then Ashmere, then the city. Everything opens.', 'green', 220, 150),
    note('root', 490, 620, 'Do they want to be found?', 'white', 120, 110),

    thing('chart', 'root', {
      type: 'faction', name: 'The Quiet Chart', status: 'draft', x: 700, y: 500, art: { kind: 'emblem', variant: 'eye', seed: 31, color: '#a58be0' }, tags: ['pilots', 'secrets'],
      summary: 'A brotherhood of pilots who keep the only true map of the river. They sell directions and never sell the map.',
      fields: { goal: 'To keep the river free of owners', leader: 'Three senior pilots who are never in port together', methods: 'Half-truths, high fees, memorised numbers', base: 'A table in every harbour bar, usually the worst one', members: 'Pilots who have been lost once and came home' },
      doc: `The map is not written down. Each member learns a stretch of the river as a song, and no one is taught two neighbouring stretches. To see the whole of it you would have to get thirty-one pilots into one room, and they have rules about that.

They warn ships of shallows and will not say how they knew. In 350 the Chart quietly told its own members not to winter at Vey. Four hundred people took the hint. It has been a hard thing to belong to since, and every new member is told, on the first night, before the singing.

[Dov Marrable](world:$dov) learned his verse from a woman who wept while she taught it. He has worked out that it no longer fits the water. It fits the water as it was.`,
    }),
    thing('sill', 'root', {
      type: 'species', name: 'The Sill', status: 'draft', x: 1010, y: 540, art: { kind: 'glyph', variant: 'species', seed: 909, color: '#6fc7a0' }, tags: ['aliens'],
      summary: 'Ribbon-like creatures forty metres long who live in the current and rest in the shade of ships. They have no word for "before", only for "upstream".',
      fields: { homeworld: 'The river itself', appearance: 'A long pale ribbon with a darker edge, folded like a letter when at rest', lifespan: 'They say it depends on which way you are facing', senses: 'They taste mass. A loaded ship is delicious', society: 'Families that travel in file and argue along the line', needs: 'The current. Out of it they dry, and curl' },
      doc: `Most crews think of the Sill as weather until one knocks. They come alongside for the shade and pay for it by pushing, which is why a ship with company always arrives early.

They speak by pressing on the hull. A patient engineer with one hand on the plating can follow it. They have no past tense. Things are upstream or downstream, and to them a dead friend is simply some way up the river and could be visited, if anybody were strong enough to swim that far.

Asked about 351, they do not say that the river moved. They say that someone **shut a door**, and they are puzzled to be asked who, as they had understood that it was us.

[Nine Upstream](world:$nine) has come to talk about the door.`,
    }),
    thing('history', 'root', {
      type: 'note', name: 'History of the Drift', status: 'canon', view: 'card', x: 1310, y: 540, tags: ['timeline'],
      art: { kind: 'glyph', variant: 'event', seed: 5, color: '#e8c05f' },
      summary: 'The dated events, in one place. Open it as a board, or see the same things on the timeline.',
      doc: `The dates here are the ones that both powers print. Where they disagree about the *reasons*, the event's own page gives each side.

People in the cluster tell their age by the river. You are "old water" if you were born before [the Shift](world:$shift) and "new water" if after, and old water is owed the seat by the window.

Three gaps are worth filling: who first entered the river, what became of the queen who died in 141, and what the League did in the two years before it had a name.`,
    }),
    thing('story', 'root', {
      type: 'story', name: 'The Lamplighter\'s Debt', status: 'draft', view: 'card', x: 700, y: 790, tags: ['main story'],
      art: { kind: 'glyph', variant: 'story', seed: 6, color: '#f0a35e' },
      summary: 'A keeper relights a dead lamp to comfort her city. It turns out to be the most dangerous thing anyone has done in sixty-one years.',
      fields: { question: 'If the river comes home, who pays for it?', lead: 'Ines Okarro', ending: 'Ines with her hand on the lamp, and both cities asking' },
      doc: `The shape of it: [Ines](world:$ines) lights the lamp for a small, human reason. A ship arrives that should not be able to. By the middle she knows that the lamp works, and by the end she knows what it does to people she has never met.

Neither city is wrong. If the scenes start to make one of them wrong, stop and give the other a better speech.

## Still to solve

- [ ] Why has nobody tried the lamp before? Laziness is a bad answer. Shame might be a good one.
- [ ] Give [Admiral Tarn](world:$tarn) a scene before the last one.
- [x] The dead ship needs somebody alive on it.`,
    }),
    note('root', 1010, 830, 'What would you do with the lamp? Write the answer here before you read scene five.', 'violet'),
    note('root', 1240, 830, 'TRY THE LOOSE ENDS VIEW. Two contradictions were left in this world on purpose: a birthday that cannot be right, and a pair of powers who are friends and enemies at once. See if you can mend them.', 'yellow', 280, 190),

    // ---------- Vey, and down into it ----------
    thing('amber', '$vey', {
      type: 'star', name: 'The Amber', status: 'canon', x: 0, y: 0, art: { kind: 'star', variant: 'yellow', seed: 61 },
      summary: 'A small steady sun the colour of weak tea. Harbour pilots used to say you could smell the port when it turned that shade.',
      fields: { class: 'K', age: 'Old and in no hurry', hazards: 'None. It is the one thing here that never let anybody down' },
    }),
    thing('ashmere', '$vey', {
      type: 'planet', name: 'Ashmere', status: 'canon', x: 300, y: -60, art: { kind: 'planet', variant: 'ocean', seed: 6112 }, tags: ['home'],
      summary: 'A grey, wet, handsome planet, mostly tidal flats. It took in the crews of six hundred stranded ships and has never presented the bill.',
      fields: { climate: 'Rain, then the smell of rain', gravity: '0.94 g', atmosphere: 'Breathable, peaty', day: '29 hours; the extra ones are for soup', population: '40 million', government: 'Parish councils and one long table', exports: 'Nothing, for sixty-one years. Before that, pilots' },
      doc: `The tides on Ashmere run for thirty kilometres. Twice a day the sea leaves, and people walk out with rakes and lanterns to see what it has forgotten. It is the oldest trade here and has become a sort of religion since the river did the same thing on a larger scale and did not come back.

Stranded crews married in. You can still see it in the surnames, and in the kitchens, where eleven kinds of dumpling are defended with real heat.

In 349 the parishes voted to stop paying the Regency's harbour tax. They were rather pleased with themselves. When the river went, two years later, a good many people concluded that they had been punished, and some of the oldest still will not hear [the refusal](world:$refusal) discussed at table.

The capital, such as it is, is [Low Lantern](world:$city).`,
    }),
    thing('constancy', '$vey', {
      type: 'station', name: 'Lightship Constancy', status: 'canon', view: 'token', x: 120, y: 260, start: 88, art: { kind: 'station', variant: 'spire', seed: 88, color: '#e6c36a' }, tags: ['lightship'],
      summary: 'The lamp that marked the harbour mouth, dark since 351. The official log says it failed. The switch was found in the off position.',
      fields: { purpose: 'Marking the edge of the river', owner: 'The Regency Admiralty; possession disputed by moss', population: '1, on alternate weeks' },
      doc: `A lightship is a tower with a lamp at one end and a kettle at the other. This one was kept by nine generations of the same family. The last two have stood in it with nothing to mark.

The lamp is the size of a cottage. It gives a light no one can see, on a band that no instrument at Vey was built to read, and it draws far more power than a marker ought to need. The manual says why on page 212. Page 212 was cut out, with a sharp knife, by somebody who then put the manual back in its proper place.

[Ines](world:$ines) goes up every second week to sweep. She has read the rest of the manual many times.`,
    }),
    note('$vey', 480, 180, 'Vey has two populations: people whose families chose this place, and people whose ship happened to be parked. Who runs things?', 'blue', 220, 160),
    note('$vey', -260, 20, 'What does the empty harbour look like from the ground at night?', 'yellow'),

    thing('city', '$ashmere', {
      type: 'settlement', name: 'Low Lantern', status: 'canon', x: 0, y: 0, art: { kind: 'glyph', variant: 'settlement', seed: 14, color: '#d69a6a' }, tags: ['home'],
      summary: 'A harbour city built out of its own ships. The cathedral is an upturned freighter, and the trams run on what used to be docking rails.',
      fields: { population: '2.1 million', government: 'The long table, where anyone may sit and most regret it', trade: 'Tide goods, needles, repair of the irreparable' },
      doc: `When it was clear that nobody was coming, the city was short of everything except hulls. So the hulls came down from orbit, one at a time, and were turned into roofs. Streets take their names from the ships that cover them. You can live at 9, Reasonable Profit, or be buried from Our Lady of Demurrage.

At dusk every window puts out a lamp. The custom started in the first winter, to show the crews still in orbit where the houses were. The last crew came down in 354. The lamps went on being lit, and it is thought slightly shocking to ask what for.

Go to [the Tide Room](world:$tideroom) for company and to [the Stair of Names](world:$stair) to be left alone.`,
    }),
    note('$ashmere', 280, 20, 'Next: the farms inland. What do they think of the city and its lamps?', 'green'),

    thing('tideroom', '$city', {
      type: 'location', name: 'The Tide Room', status: 'canon', x: 0, y: 0, art: { kind: 'glyph', variant: 'location', seed: 21, color: '#d9826b' }, tags: ['bar'],
      summary: 'A bar in the old ticket hall, under the departures board. The board is repainted every spring with the sailings for 351.',
      fields: { kind: 'Bar, waiting room, unofficial parliament', owner: 'Mother Oyelaran, who won it in a raffle', mood: 'Steam, wool, unfinished arguments' },
      doc: `The benches still face the gates. Regulars have their own places along Gate 4, which was the evening boat to [Corrow](world:$corrow), and there is a brass plate for a man who waited there each night for thirty years with his bag packed. His widow drinks at Gate 6. She says it was a very small bag.

No clock in the room agrees with another. Mother Oyelaran sets them wrong on purpose, on the theory that a person who does not know how late it is will buy soup.

By custom, if you announce that you are leaving, the whole room says "Safe water." It is only the walk home. They say it anyway, and they mean it.`,
    }),
    thing('stair', '$city', {
      type: 'location', name: 'The Stair of Names', status: 'draft', x: 290, y: 0, art: { kind: 'glyph', variant: 'location', seed: 22, color: '#a3abb8' },
      summary: 'Four hundred steps down to the mud, each cut with the name of a ship that tried to leave under its own power.',
      fields: { kind: 'Memorial', owner: 'The masons, who will not take payment', mood: 'Wind, wet stone, patience' },
      doc: `The ships are not dead. That is the difficulty with it as a memorial. By the masons' arithmetic the nearest is less than a third of the way to [Corrow](world:$corrow), and aboard her the grandchildren of the crew are about to have children.

People come down here to talk to them. The names at the bottom go under at high tide, and families of those ships keep a tide table in the kitchen.

One step near the top was left blank. It was cut last winter: [Patient Margin](world:$margin). The mason says that he was paid in League coin, and the League did not exist when Vey was cut off.`,
    }),
    thing('ines', '$city', {
      type: 'character', name: 'Ines Okarro', status: 'canon', x: 0, y: 270, start: 380, art: { kind: 'glyph', variant: 'character', seed: 380, color: '#e9a0a6' }, tags: ['lead'],
      summary: 'Keeper of a lamp that marks nothing. Thirty-two, exact, funny when tired, and no longer able to say who she is doing it for.',
      fields: { role: 'Tenth keeper of the lightship', species: 'Human', home: 'Low Lantern, in the keeper\'s house', wants: 'To do the job properly once', needs: 'To be asked, for a change, what she thinks', secret: 'She lit the lamp because her father was dying and wanted to see it' },
      doc: `The Okarros have kept the lamp since 88. Her grandfather was on watch the night the river went, and swore to his death that he had not touched the switch. The city believed him, to his face.

She sweeps. She oils. She logs *lamp dark, visibility good* in a neat hand, every second week. When her father asked to see it lit, once, she spent four months splicing cable from the tram depot, and told the depot it was for the trams.

It burned for nine hours. He watched the dial, since there is nothing else to see, and said that it was a good colour. He died in the morning. She meant to turn it off.

Nine days later there was a ship.`,
    }),
    shortcut('$city', '$constancy', 340, 290),
    note('$city', 560, 40, 'The brass plate at Gate 4: what was in the bag?', 'yellow'),

    // ---------- people and ships elsewhere ----------
    thing('tarn', '$regency', {
      type: 'character', name: 'Admiral Ilse Tarn', status: 'draft', x: 0, y: 0, start: 381, art: { kind: 'glyph', variant: 'character', seed: 381, color: '#d9694f' }, tags: ['regency'],
      summary: 'Commander of the lightship service and hero of the Corrow blockade. She has been asked for her birth certificate twice and has mislaid it twice.',
      fields: { role: 'Admiral of the Lights', species: 'Human', home: 'Orsola, by her own account', wants: 'The file from 351', needs: 'To be believed about something small', secret: 'She has a sister\'s medals' },
      doc: `Tall, dry, never raises her voice, always has a pencil. The crews adore her. She knows every keeper by name and writes to them at midwinter, in her own hand, all thirty-one.

Her record from the blockade is superb. It mentions a wound that she does not appear to have.

When word comes that a lamp has been lit at Vey, she is the only person in the Admiralty who does not ask how. She asks how long. Then she cancels her appointments and sends for a chart of [Marrow](world:$marrow).`,
    }),
    note('$regency', 290, 20, 'Her dates do not add up. A slip of the pen, or did she take someone else\'s place?', 'coral'),
    thing('daylight', '$league', {
      type: 'ship', name: 'Borrowed Daylight', status: 'canon', x: 0, y: 0, start: 398, art: { kind: 'ship', variant: 'scout', seed: 398, color: '#4f9fc4' }, tags: ['league'],
      summary: 'A fast, narrow courier with a second mortgage. The heating works in either the cockpit or the cabin, and there is a rota.',
      fields: { class: 'River courier', crew: '2 and a passenger who regrets it', owner: 'Dov Marrable, and the Bank of Marrow', drive: 'A keel for the current, an engine for the last mile', armament: 'A loud horn' },
      doc: `She was built to carry contracts, and has a safe where another ship would have a galley. Meals are cooked on the keel housing. After a hard run everything tastes faintly of tin.

The patch on her port side is not a repair. It is a bare square of hull, kept free of paint, where a hand can be laid flat to feel what is swimming alongside. [Dov](world:$dov) has worn it smooth. On quiet runs he leaves the cockpit altogether and flies from there, by touch, with a very long lead on the controls.`,
    }),
    thing('dov', '$league', {
      type: 'character', name: 'Dov Marrable', status: 'canon', x: 290, y: 0, start: 374, art: { kind: 'glyph', variant: 'character', seed: 374, color: '#4f9fc4' }, tags: ['pilot'],
      summary: 'A river pilot who sings under his breath and gets lost on dry land. He knows one-thirty-first of a secret.',
      fields: { role: 'Pilot, member of the Quiet Chart', species: 'Human', home: 'Marrow, over a rope shop', wants: 'To pay off the ship', needs: 'To hear the verse next to his', secret: 'He has been writing the songs down' },
      doc: `Dov has a tenor voice, two coats and a horror of being thanked. He was lost at twenty-two for nineteen days and came back speaking a little Sill, which mostly consists of learning to wait.

He keeps a notebook. In it are his own verse and four others, picked up from pilots in their cups. Each of them is wrong in the same direction. He has laid a ruler across the errors, and it points at Vey.

If the Chart finds the notebook they will not hurt him. They will simply stop telling him where the shallows are.`,
    }),
    thing('nine', '$league', {
      type: 'character', name: 'Nine Upstream', status: 'idea', x: 580, y: 0, art: { kind: 'glyph', variant: 'character', seed: 919, color: '#6fc7a0' }, tags: ['aliens', 'envoy'],
      summary: 'A Sill who has folded itself into a flooded cargo hold in Marrow harbour, and asks every visitor the same courteous question.',
      fields: { role: 'Envoy, or possibly a relative of the river', species: 'Sill', home: 'Upstream', wants: 'The door opened', needs: 'Water, shade, a listener with warm hands', secret: 'It knows how the story ends and thinks we do too' },
      doc: `The hold is kept dark and full. You sit on the ladder and put your palm to the glass. After some minutes there is a pressure, like someone leaning on the other side of a door.

The question is: *When you closed it, were you cold?*

So far eleven officials have reported this as a mistranslation. The twelfth, a junior clerk, thought about it and answered that she did not know, but that somebody probably had been. The pressure changed. She has been moved to another department, and still comes down on her lunch break to sit on the ladder.`,
    }),
    thing('margin', '$corrow', {
      type: 'ship', name: 'Patient Margin', status: 'draft', x: 0, y: 0, start: 371, art: { kind: 'ship', variant: 'freighter', seed: 371, color: '#c9a15f' }, tags: ['lost'],
      summary: 'A bulk freighter that left the Corrow yard in 409 and never arrived. Three years later it turned up at Vey with the kettle warm.',
      fields: { class: 'Bulk freighter', crew: '6; five by the time it reached Vey', owner: 'A company that has already collected the insurance', drive: 'River keel', armament: 'None' },
      doc: `The crew believe they have been out for nine days. Their milk agrees with them.

They were carrying one item from the yard, crated, forty tonnes, papers sealed by both inspectors: the thirty-second lamp. The address on the crate is a stretch of empty river a little below [Marrow](world:$marrow).

One of the six got off on the way. The other five are clear that this is what happened, and cannot be brought to say where there was to get off.`,
    }),
    note('$corrow', 290, 20, 'If a lamp holds the river in place, what was number thirty-two for?', 'violet'),

    // ---------- history ----------
    thing('crossing', '$history', {
      type: 'era', name: 'The Crossing', status: 'canon', x: 0, y: -540, start: 0, end: 141, art: { kind: 'glyph', variant: 'era', seed: 0, color: '#6fc7d8' },
      summary: 'A century and a half of people learning where the river goes by not coming back from where it does not.',
      fields: { theme: 'Trust, and what it costs to be first', mood: 'Bright, reckless, short of blankets', power: 'Whoever owned a ship', turning: 'A monarchy runs out of heirs' },
    }),
    thing('long-regency', '$history', {
      type: 'era', name: 'The Long Regency', status: 'canon', x: 290, y: -540, start: 141, end: 351, art: { kind: 'glyph', variant: 'era', seed: 141, color: '#d9694f' },
      summary: 'Two centuries of a temporary government doing nothing permanent, very thoroughly.',
      fields: { theme: 'How a stopgap becomes the way things are', mood: 'Orderly, polite, faintly embarrassed', power: 'The Regency, until further notice', turning: 'The river moves' },
      doc: `Nobody alive in these years thought of them as an age. They were waiting for one to begin.

The lamps were lit, the harbour tax went up, and every form had a line at the bottom for the monarch to sign. It was left blank. Children learned to leave it blank neatly.

It ended in one night, with [the Shift](world:$shift).`,
    }),
    thing('shifted', '$history', {
      type: 'era', name: 'The Shifted Years', status: 'draft', x: 580, y: -540, start: 351, art: { kind: 'glyph', variant: 'era', seed: 351, color: '#b9a3e3' },
      summary: 'Everything is eleven light years from where the maps say. Some people have done very well out of it.',
      fields: { theme: 'Who gets to decide that a loss was nobody\'s fault', mood: 'Prosperous in one place, silent in eight', power: 'The Regency on paper, the League in practice' },
    }),
    thing('e-regency', '$history', {
      type: 'event', name: 'The Regency proclaimed', status: 'canon', x: 0, y: 0, start: 141, art: { kind: 'glyph', variant: 'event', seed: 141, color: '#d9694f' },
      summary: 'Eleven quarrelling houses failed to choose a monarch and appointed a caretaker until morning.',
      fields: { cause: 'A dead queen and too many cousins', outcome: 'A temporary government, now in its 271st year', remembered: 'With a holiday called Morning, on which nothing opens' },
    }),
    thing('refusal', '$history', {
      type: 'event', name: 'The Ashmere refusal', status: 'canon', x: 290, y: 0, start: 349, art: { kind: 'glyph', variant: 'event', seed: 349, color: '#5fb8a6' },
      summary: 'The parishes of Ashmere voted to stop paying harbour tax and sent the Regency a polite letter and a barrel of eels.',
      fields: { cause: 'A third increase in one year', outcome: 'No reply, which should have worried them', remembered: 'At Vey, in lowered voices' },
    }),
    thing('shift', '$history', {
      type: 'event', name: 'The Shift', status: 'canon', x: 580, y: 0, start: 351, art: { kind: 'glyph', variant: 'event', seed: 351, color: '#6fc7d8' }, tags: ['turning point'],
      summary: 'In one night the river left its bed and settled eleven light years away. Eight systems went silent and one pumping station became a city.',
      fields: { cause: 'Natural variation, says the inquiry of one afternoon', outcome: 'Vey stranded, Marrow made', remembered: 'As the Leaving, or the Gift. It depends where you are sitting' },
      doc: `The keepers' logs agree to the minute. At 02:14 the current slackened along the whole Vey reach. At 02:20 it was gone. There was no sound. Dogs in [Low Lantern](world:$city) walked down to the water's edge and sat.

At [Marrow](world:$marrow) a night pumpman called Emeric Brandt felt his cup slide along the bench and caught it without looking, the way a pilot would. He had never been on a ship.

**Regency account:** rivers move. **League account:** rivers move, and finders are keepers. **Pilots' account:** they would rather not say, and will buy you a drink.

For a third version, see [What the file says](world:$truth).`,
    }),
    thing('blockade', '$history', {
      type: 'event', name: 'The Corrow blockade', status: 'canon', x: 0, y: 270, start: 377, end: 380, art: { kind: 'glyph', variant: 'event', seed: 377, color: '#e0604c' }, tags: ['war'],
      summary: 'The League seized the lightship yard, and the Regency closed the river around it for three years.',
      fields: { cause: 'The League wanted a lightship of its own and was refused the reason why not', outcome: 'Nineteen thousand dead, most of them of hunger', remembered: 'By what people ate' },
      doc: `The League asked to buy a lamp. The Regency declined. The League asked why a marker light should be a state secret, received an extremely courteous letter, and sent marines.

Neither fleet did much fighting. Ships sat across the bend for three years while the yard ate its glue. Officers on the blockade line could hear the yard's radio, which played dance music every evening until the second winter.

The bakery that broke the siege, by simply rowing across, is now a chain.

Several careers were made here. [Admiral Tarn's](world:$tarn) was one.`,
    }),
    thing('treaty', '$history', {
      type: 'event', name: 'The Treaty of Lamps', status: 'canon', x: 290, y: 270, start: 380, art: { kind: 'glyph', variant: 'event', seed: 380, color: '#e8c05f' },
      summary: 'Peace, shared inspection of the yard, and a clause forbidding either side to ask the other about 351.',
      fields: { cause: 'Both sides had run out of candles', outcome: 'An alliance on paper', remembered: 'Annually, with a dinner nobody enjoys' },
    }),
    thing('loss', '$history', {
      type: 'event', name: 'Loss of the Patient Margin', status: 'draft', x: 580, y: 270, start: 409, art: { kind: 'glyph', variant: 'event', seed: 409, color: '#8b8172' },
      summary: 'A freighter left Corrow with one crate and did not arrive. The search was called off after a day, by both powers, within the same hour.',
      fields: { cause: 'Unknown', outcome: 'An insurance payment made with unusual speed', remembered: 'Hardly at all, which took some effort' },
    }),
    thing('relit', '$history', {
      type: 'event', name: 'The lamp at Vey is lit', status: 'canon', x: 870, y: 270, start: 412, art: { kind: 'glyph', variant: 'event', seed: 412, color: '#f2b84b' }, tags: ['now'],
      summary: 'For nine hours, then for good. Two days later the cups at Marrow slid the wrong way.',
      fields: { cause: 'A dying man asked to see it', outcome: 'You are here', remembered: 'It is still happening' },
    }),
    thing('truth', '$history', {
      type: 'note', name: 'What the file says', status: 'idea', view: 'card', x: 870, y: 0, tags: ['secret', 'spoiler'],
      art: { kind: 'glyph', variant: 'note', seed: 212, color: '#b9b4c9' },
      summary: 'One possible truth about 351. Marked as an idea: nothing else in the world depends on it yet.',
      doc: `Lightships do not mark the river. They hold it. Each lamp pins the current to its bank, and page 212 explains how, and the Admiralty has known since the first century.

In 351 the Regency wished to frighten [Ashmere](world:$ashmere). The order was to put out one lamp for one hour. A lieutenant carried it aboard [Constancy](world:$constancy), waited until the keeper had gone to make tea, and turned the switch.

The river went, like a rope let go at one end. By the time the lamp could be lit again there was nothing within reach to hold. The lieutenant cut out the page, and the Regency lost eight systems by its own hand and could never tell anyone, since the League would then have understood exactly what it was sitting beside.

## What follows if this is true

- A lamp relit at Vey will slowly pull the river home, and thirty-one million people at [Marrow](world:$marrow) will be left in the dark.
- Somebody has already thought of this, and had a thirty-second lamp made.
- The lieutenant would be eighty-four now. Is there a grave?`,
    }),
    note('$history', 1160, 20, 'Drag "What the file says" to canon when you are sure. Until then it can be wrong.', 'violet'),

    // ---------- the story ----------
    thing('s1', '$story', {
      type: 'scene', name: '1. Nine hours', status: 'canon', view: 'page', x: 0, y: 0, art: { kind: 'glyph', variant: 'scene', seed: 1, color: '#f3b98a' },
      summary: 'Ines lights the lamp for her father. It has no visible light, so they watch a needle.',
      fields: { where: 'Lightship Constancy', who: 'Ines, her father', turn: 'The lamp is lit, and she does not turn it off' },
      doc: `Begin with the cable, stolen, heavy, warm from the trams.

He has dressed for it. He has his good collar on over his pyjamas. She throws the switch, and what happens is that a needle moves. He looks at it for a long while.

"That's a good colour," he says.

She laughs, and then sees that he is not joking. He describes the harbour with six hundred ships in it, as though he had seen it. He was born the winter after. She lets him have the ships.

*End on the needle.*`,
    }),
    thing('s2', '$story', {
      type: 'scene', name: '2. A ship at the gate', status: 'draft', view: 'page', x: 380, y: 0, art: { kind: 'glyph', variant: 'scene', seed: 2, color: '#f3b98a' },
      summary: 'The first arrival in sixty-one years. In the Tide Room nobody dares stand up.',
      fields: { where: 'The Tide Room', who: 'Everyone, then five strangers', turn: 'Vey can be reached' },
      doc: `The departures board has an arrivals side. It has faced the wall since 351.

A boy comes in and says that there is a ship. No one moves. Mother Oyelaran puts down her cloth, goes to the board, and with some difficulty turns it round.

The crew of the [Patient Margin](world:$margin) come in wanting soup and the date. They are told the date. They laugh, and look about for somebody to laugh with.

In the silence a woman at Gate 6 asks whether there is a boat this evening.`,
    }),
    thing('s3', '$story', {
      type: 'scene', name: '3. The cups at Marrow', status: 'draft', view: 'page', x: 760, y: 0, art: { kind: 'glyph', variant: 'scene', seed: 3, color: '#f3b98a' },
      summary: 'Across the cluster, Dov feels the river pull the wrong way, and the envoy in the hold stops asking its question.',
      fields: { where: 'Marrow harbour', who: 'Dov, Nine Upstream', turn: 'Dov knows where the river is going' },
      doc: `It is a small thing: a glass that slides left. The whole bar goes quiet, because every person in it practised for this at school.

[Dov](world:$dov) goes down to the flooded hold and puts his hand on the glass. For the first time there is no question. There is only a pressure, steady and enormous, like someone leaning their forehead on the other side.

*Thank you*, it says. *It was so cold.*

He asks what it means. It has already begun to unfold, and the hold is far too small for it.`,
    }),
    thing('s4', '$story', {
      type: 'scene', name: '4. Page 212', status: 'idea', view: 'page', x: 1140, y: 0, art: { kind: 'glyph', variant: 'scene', seed: 4, color: '#f3b98a' },
      summary: 'Dov reaches Vey on the returning current and tells Ines what her lamp will cost.',
      fields: { where: 'The Stair of Names, tide coming in', who: 'Ines, Dov', turn: 'She understands that it is a choice' },
      doc: `He is not good at it. He begins with rope shops and wedding cakes, and a tram stop with a number on it. She thinks he is homesick.

He says thirty-one million. She says forty. They both hear how that sounds.

The water has covered six ships by now. They move up a step and go on talking. They move up another.

Halfway up she asks what the rope shop is called. He tells her. After that neither of them can use the numbers.`,
    }),
    thing('s5', '$story', {
      type: 'scene', name: '5. Hand on the switch', status: 'idea', view: 'page', x: 1520, y: 0, art: { kind: 'glyph', variant: 'scene', seed: 5, color: '#f3b98a' },
      summary: 'An admiral, a pilot and a keeper stand in a tower with one kettle. There is a crate below that nobody has opened.',
      fields: { where: 'Lightship Constancy', who: 'Ines, Dov, Admiral Tarn', turn: 'Undecided' },
      doc: `Three people and two cups. The river is close enough now to rattle the spoon.

[Admiral Tarn](world:$tarn) has the authority to order it and does not. She asks Ines what she thinks. It should land as the first time anyone has. Let her take as long over the answer as she needs.

Possible endings:

- The river splits, and both cities get half of what they need.
- She turns it off, and the city lights its windows.
- She takes the crate downstairs and starts to read the label.`,
    }),
    shortcut('$story', '$ines', 0, 440, 'card'),
    shortcut('$story', '$dov', 760, 440, 'card'),
    note('$story', 280, 440, 'Ines says very little in scene 1. Save her first long speech for the stairs.', 'yellow'),
    note('$story', 1520, 440, 'Three endings. Which is the one you are avoiding?', 'coral'),

    // ---------- the same scenes as a book ----------
    { op: 'folder.create', ref: 'book', kind: 'book', name: "The Lamplighter's Debt" },
    { op: 'folder.create', ref: 'part1', kind: 'section', name: 'Part one: The lamp', parentId: '$book' },
    { op: 'folder.create', ref: 'part2', kind: 'section', name: 'Part two: The river', parentId: '$book' },
    { op: 'shelf.place', id: '$s1', parentId: '$part1' },
    { op: 'shelf.place', id: '$s2', parentId: '$part1' },
    { op: 'shelf.place', id: '$s3', parentId: '$part2' },
    { op: 'shelf.place', id: '$s4', parentId: '$part2' },
    { op: 'shelf.place', id: '$s5', parentId: '$part2' },

    // ---------- connections ----------
    rel('regency', 'war', 'league', 'The blockade of Corrow'),
    rel('league', 'allied', 'regency', 'By the Treaty of Lamps'),
    rel('league', 'trades', 'chart', 'Buys directions by the week'),
    rel('regency', 'rival', 'chart', 'Would like the map'),
    rel('regency', 'rules', 'orsola'),
    rel('league', 'based', 'marrow'),
    rel('sill', 'from', 'drift'),
    rel('drift', 'route', 'marrow', 'Since 351'),
    rel('drift', 'route', 'orsola'),
    rel('ines', 'leads', 'constancy', 'Tenth keeper'),
    rel('ines', 'related', 'tideroom', 'Gate 4, Thursdays'),
    rel('dov', 'owns', 'daylight', 'Most of it'),
    rel('dov', 'member', 'chart'),
    rel('dov', 'related', 'nine', 'He is the only one who waits long enough'),
    rel('refusal', 'causes', 'shift', 'If the file is right'),
    rel('shift', 'created', 'league'),
    rel('blockade', 'causes', 'treaty'),
    rel('blockade', 'involves', 'tarn', 'Commanded a picket ship, says her record'),
    rel('blockade', 'involves', 'regency'),
    rel('blockade', 'involves', 'league'),
    rel('loss', 'involves', 'margin'),
    rel('loss', 'causes', 'relit', 'No one has proved a link'),
    rel('relit', 'involves', 'ines'),
    rel('s1', 'causes', 's2', 'The lamp draws a ship'),
    rel('s2', 'causes', 's3', 'And the river with it'),
    rel('s3', 'causes', 's4', 'Dov follows the pull'),
    rel('s4', 'causes', 's5', 'Now she knows'),
  ]
}
