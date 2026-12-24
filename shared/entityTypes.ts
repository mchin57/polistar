/**
 * What kinds of thing a world can hold. Types only suggest: any field can be
 * left empty, any custom field added, and anything can be nested in anything.
 */
import type { Art, ArtKind, BoardBackground, EntityView } from './types.ts'

export interface FieldDef {
  key: string
  label: string
  /** Shown as the placeholder: a question or an example, never required. */
  hint: string
}

export interface EntityType {
  key: string
  label: string
  plural: string
  /** Groups the "add" menu and the library. */
  group: 'Space' | 'Places' | 'Powers' | 'Life' | 'Things' | 'Story'
  /** lucide-react icon name */
  icon: string
  color: string
  view: EntityView
  background: BoardBackground
  art?: ArtKind
  fields: FieldDef[]
  /** Questions offered beside an empty document. */
  prompts: string[]
  /** Types usually nested inside; listed first in the add menu. */
  inside: string[]
}

const f = (key: string, label: string, hint: string): FieldDef => ({ key, label, hint })

export const ENTITY_TYPES: EntityType[] = [
  {
    key: 'world', label: 'World', plural: 'Worlds', group: 'Space', icon: 'Orbit', color: '#c9c4dc', view: 'card', background: 'stars', art: 'galaxy',
    fields: [f('premise', 'Premise', 'The one-line pitch'), f('tone', 'Tone', 'Hopeful, bleak, pulpy, strange'), f('hardness', 'Science', 'Hard, soft, or somewhere between')],
    prompts: ['What is the one thing about this world that is not true of ours?', 'Who has power, and what are they afraid of losing?', 'What does everyone here believe that is wrong?'],
    inside: ['galaxy', 'region', 'system', 'empire', 'faction', 'economy', 'species', 'era', 'event', 'story', 'chapter'],
  },
  {
    key: 'galaxy', label: 'Galaxy', plural: 'Galaxies', group: 'Space', icon: 'Galaxy', color: '#a99be8', view: 'token', background: 'stars', art: 'galaxy',
    fields: [f('shape', 'Shape', 'Spiral, ring, elliptical'), f('size', 'Size', 'How long does it take to cross?'), f('travel', 'How ships cross it', 'Gates, lanes, drives, or they do not')],
    prompts: ['How much of it is mapped, and by whom?', 'What lies in the part nobody visits?'],
    inside: ['region', 'system', 'empire', 'phenomenon'],
  },
  {
    key: 'region', label: 'Region', plural: 'Regions', group: 'Space', icon: 'Hexagon', color: '#7fa8f0', view: 'card', background: 'stars', art: 'nebula',
    fields: [f('control', 'Controlled by', 'One power, several, or nobody'), f('importance', 'Why it matters', 'Trade, resources, history'), f('danger', 'Dangers', 'What do pilots warn each other about?')],
    prompts: ['What do people from here call it, and what do outsiders call it?', 'Who is fighting over it?'],
    inside: ['system', 'station', 'phenomenon', 'faction', 'economy'],
  },
  {
    key: 'system', label: 'Star system', plural: 'Star systems', group: 'Space', icon: 'Sun', color: '#f2b84b', view: 'token', background: 'stars', art: 'system',
    fields: [f('star', 'Star', 'Yellow dwarf, binary, dying giant'), f('control', 'Controlled by', 'Who collects the taxes?'), f('population', 'Population', 'Billions, or a crew of nine'), f('access', 'Getting there', 'Jump points, lanes, distance')],
    prompts: ['Why did anyone settle here?', 'What is the first thing a visitor notices?'],
    inside: ['star', 'planet', 'moon', 'station', 'phenomenon'],
  },
  {
    key: 'star', label: 'Star', plural: 'Stars', group: 'Space', icon: 'Sun', color: '#ffc766', view: 'token', background: 'stars', art: 'star',
    fields: [f('class', 'Class', 'O, B, A, F, G, K, M, neutron'), f('age', 'Age', 'Young, stable, dying'), f('hazards', 'Hazards', 'Flares, radiation')],
    prompts: ['What stories do people tell about this star?'], inside: ['planet', 'station'],
  },
  {
    key: 'planet', label: 'Planet', plural: 'Planets', group: 'Space', icon: 'Globe', color: '#5fb8a6', view: 'token', background: 'stars', art: 'planet',
    fields: [f('climate', 'Climate', 'What is the weather trying to do to you?'), f('gravity', 'Gravity', '1.0 g is Earth'), f('atmosphere', 'Air', 'Breathable, toxic, none'), f('day', 'Day length', '26 hours'), f('population', 'Population', 'How many, and who'), f('government', 'Government', 'Who is in charge?'), f('exports', 'Known for', 'What does everyone else want from it?')],
    prompts: ['What does it smell like when the airlock opens?', 'Who lives well here, and who pays for it?', 'What is buried under the oldest city?'],
    inside: ['moon', 'settlement', 'location', 'species', 'faction', 'economy', 'character'],
  },
  {
    key: 'moon', label: 'Moon', plural: 'Moons', group: 'Space', icon: 'Moon', color: '#a3abb8', view: 'token', background: 'stars', art: 'planet',
    fields: [f('climate', 'Surface', 'Ice, dust, ocean'), f('gravity', 'Gravity', '0.2 g'), f('use', 'Used for', 'Mining, prison, resort')],
    prompts: ['What can you see in the sky from here?'], inside: ['settlement', 'location', 'station'],
  },
  {
    key: 'phenomenon', label: 'Phenomenon', plural: 'Phenomena', group: 'Space', icon: 'Sparkles', color: '#e07fc4', view: 'token', background: 'stars', art: 'nebula',
    fields: [f('nature', 'What it is', 'Nebula, black hole, rift, signal'), f('effect', 'What it does', 'To ships, minds, time'), f('explanation', 'Accepted explanation', 'And who disagrees?')],
    prompts: ['What happened to the first people who went in?'], inside: ['station', 'location', 'event'],
  },
  {
    key: 'station', label: 'Station', plural: 'Stations', group: 'Places', icon: 'Satellite', color: '#8fb3c9', view: 'card', background: 'stars', art: 'station',
    fields: [f('purpose', 'Built for', 'And what is it used for now?'), f('owner', 'Run by', 'On paper, and in practice'), f('population', 'Population', 'Permanent and passing through')],
    prompts: ['Which deck do the guides leave out?', 'What breaks most often?'], inside: ['location', 'character', 'faction'],
  },
  {
    key: 'settlement', label: 'City', plural: 'Cities', group: 'Places', icon: 'Building2', color: '#d69a6a', view: 'card', background: 'grid', art: 'glyph',
    fields: [f('population', 'Population', 'How many'), f('government', 'Run by', 'Mayor, governor, gang'), f('trade', 'Lives on', 'What work do people do?')],
    prompts: ['Where do people go at night?', 'What changed here in living memory?'], inside: ['location', 'character', 'faction'],
  },
  {
    key: 'location', label: 'Location', plural: 'Locations', group: 'Places', icon: 'MapPin', color: '#d9826b', view: 'card', background: 'grid', art: 'glyph',
    fields: [f('kind', 'Kind of place', 'Bar, temple, ruin, lab'), f('owner', 'Belongs to', 'Who has the keys?'), f('mood', 'Mood', 'Three words')],
    prompts: ['What happened here that people avoid mentioning?'], inside: ['location', 'character', 'artifact'],
  },
  {
    key: 'empire', label: 'Empire', plural: 'Empires', group: 'Powers', icon: 'Crown', color: '#e0604c', view: 'card', background: 'plain', art: 'emblem',
    fields: [f('government', 'Government', 'Throne, senate, algorithm'), f('ruler', 'Ruler', 'Who, and how did they get there?'), f('capital', 'Capital', 'Where power sits'), f('territory', 'Territory', 'How many worlds?'), f('ideology', 'Believes', 'What do they say they stand for?'), f('strength', 'Strength', 'Fleet, money, faith, secrets'), f('weakness', 'Weakness', 'What would bring it down?')],
    prompts: ['How does an ordinary citizen meet the state?', 'What does it do to people who leave?', 'What is it lying about?'],
    inside: ['faction', 'economy', 'system', 'planet', 'character', 'ship', 'event'],
  },
  {
    key: 'faction', label: 'Faction', plural: 'Factions', group: 'Powers', icon: 'Flag', color: '#ef8a5b', view: 'card', background: 'plain', art: 'emblem',
    fields: [f('goal', 'Wants', 'In one sentence'), f('leader', 'Led by', 'Name or council'), f('methods', 'Methods', 'What will they do, and never do?'), f('base', 'Based at', 'Where to find them'), f('members', 'Members', 'Who joins, and why?')],
    prompts: ['Who funds them?', 'Where does the group disagree with itself?'], inside: ['faction', 'character', 'ship', 'location'],
  },
  {
    key: 'economy', label: 'Economy', plural: 'Economies', group: 'Powers', icon: 'Coins', color: '#d4b04a', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('currency', 'Money', 'Coin, credit, favours, water'), f('system', 'How it works', 'Open market, guilds, state plan, gifts'), f('produces', 'Produces', 'What does it make more of than it needs?'), f('lacks', 'Runs short of', 'What must it bring in from elsewhere?'), f('partners', 'Trades with', 'And who is cut off?'), f('control', 'Controlled by', 'Who sets the prices?'), f('labour', 'Who does the work', 'Paid, owned, automated'), f('wealth', 'Rich and poor', 'How far apart are they?')],
    prompts: ['What does a day of work buy?', 'What is sold here that should not be?', 'What would make it all collapse?'],
    inside: ['faction', 'settlement', 'station', 'technology', 'event'],
  },
  {
    key: 'species', label: 'Species', plural: 'Species', group: 'Life', icon: 'Dna', color: '#7cc36a', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('homeworld', 'Homeworld', 'Where they began'), f('appearance', 'Appearance', 'What you notice first'), f('lifespan', 'Lifespan', 'In years'), f('senses', 'Senses', 'What do they perceive that others miss?'), f('society', 'Society', 'Families, hives, contracts'), f('needs', 'Needs', 'Air, heat, company')],
    prompts: ['What do other species always get wrong about them?', 'What is rude to them that is normal to us?'], inside: ['culture', 'character', 'faction'],
  },
  {
    key: 'culture', label: 'Culture', plural: 'Cultures', group: 'Life', icon: 'Drama', color: '#a8bf5a', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('beliefs', 'Beliefs', 'What is sacred?'), f('customs', 'Customs', 'Birth, death, dinner'), f('language', 'Language', 'How it sounds'), f('taboo', 'Taboo', 'What is never done?')],
    prompts: ['How do they bury their dead?'], inside: ['character', 'location'],
  },
  {
    key: 'character', label: 'Character', plural: 'Characters', group: 'Life', icon: 'UserRound', color: '#e9a0a6', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('role', 'Role', 'Captain, heir, smuggler'), f('species', 'Species', 'Human, or not'), f('home', 'From', 'Where they grew up'), f('wants', 'Wants', 'What they would say'), f('needs', 'Needs', 'What they would not'), f('secret', 'Secret', 'Who else knows?')],
    prompts: ['What do they do when nobody is watching?', 'Who would they betray everyone else for?'], inside: ['artifact', 'event'],
  },
  {
    key: 'ship', label: 'Ship', plural: 'Ships', group: 'Things', icon: 'Rocket', color: '#93a7bd', view: 'card', background: 'plain', art: 'ship',
    fields: [f('class', 'Class', 'Freighter, frigate, ark'), f('crew', 'Crew', 'How many, or how few'), f('owner', 'Belongs to', 'Registered to, stolen from'), f('drive', 'Drive', 'How it gets around'), f('armament', 'Armament', 'Official and unofficial')],
    prompts: ['What noise does it make that worries new crew?'], inside: ['character', 'location', 'technology'],
  },
  {
    key: 'technology', label: 'Technology', plural: 'Technology', group: 'Things', icon: 'Cpu', color: '#5fc0d6', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('does', 'What it does', 'In plain words'), f('cost', 'What it costs', 'Money, energy, lives'), f('limits', 'Limits', 'What can it never do?'), f('access', 'Who has it', 'And who wants it?')],
    prompts: ['How did daily life change once it existed?', 'How is it misused?'], inside: ['artifact', 'technology'],
  },
  {
    key: 'artifact', label: 'Artifact', plural: 'Artifacts', group: 'Things', icon: 'Gem', color: '#c58be0', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('origin', 'Origin', 'Who made it?'), f('holder', 'Held by', 'Now, and before'), f('power', 'Effect', 'What it does, or is said to do')],
    prompts: ['Who has died for it?'], inside: ['event'],
  },
  {
    key: 'event', label: 'Event', plural: 'Events', group: 'Story', icon: 'CalendarClock', color: '#e8c05f', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('cause', 'Cause', 'What set it off?'), f('outcome', 'Outcome', 'Who won, what broke'), f('remembered', 'Remembered as', 'By the winners, by the losers')],
    prompts: ['What would be different if this had never happened?'], inside: ['event', 'character'],
  },
  {
    key: 'era', label: 'Era', plural: 'Eras', group: 'Story', icon: 'Hourglass', color: '#8fb0d9', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('theme', 'Theme', 'What is this time about?'), f('mood', 'Mood', 'Hopeful, paranoid, exhausted'), f('power', 'Who holds power', 'And who is about to'), f('life', 'Everyday life', 'What does an ordinary day look like?'), f('turning', 'How it ends', 'What closes the door on it?')],
    prompts: ['What did people then take for granted that nobody would now?', 'What do later ages get wrong about it?', 'What would someone from the era before find most shocking?'], inside: ['event', 'character', 'empire', 'story'],
  },
  {
    key: 'story', label: 'Story', plural: 'Stories', group: 'Story', icon: 'BookOpen', color: '#f0a35e', view: 'card', background: 'plain', art: 'glyph',
    fields: [f('question', 'Question', 'What are we waiting to find out?'), f('lead', 'Follows', 'Whose story is it?'), f('ending', 'Ending', 'Where it is heading')],
    prompts: ['What is the last image?', 'What can only happen in this world?'], inside: ['scene', 'character', 'event'],
  },
  {
    key: 'scene', label: 'Scene', plural: 'Scenes', group: 'Story', icon: 'Clapperboard', color: '#f3b98a', view: 'page', background: 'plain', art: 'glyph',
    fields: [f('where', 'Where', 'Place'), f('who', 'Who', 'Who is in the room?'), f('turn', 'What changes', 'What is different by the end?')],
    prompts: ['Start as late as you can. Where is that?'], inside: ['scene'],
  },
  {
    key: 'chapter', label: 'Chapter', plural: 'Chapters', group: 'Story', icon: 'ScrollText', color: '#e3c9a0', view: 'page', background: 'plain',
    fields: [], prompts: [], inside: ['scene', 'note'],
  },
  {
    key: 'note', label: 'Page', plural: 'Pages', group: 'Story', icon: 'FileText', color: '#b9b4c9', view: 'page', background: 'plain',
    fields: [], prompts: ['Anything that has no other home yet.'], inside: ['note'],
  },
  {
    key: 'collection', label: 'Collection', plural: 'Collections', group: 'Story', icon: 'Folder', color: '#a9a4ba', view: 'card', background: 'plain',
    fields: [], prompts: ['What do these have in common?'], inside: ['note', 'collection'],
  },
]

const byKey = new Map(ENTITY_TYPES.map((t) => [t.key, t]))

/** Unknown (custom) types behave like a plain page, keeping their own name. */
export function entityType(key: string): EntityType {
  return byKey.get(key) ?? { ...byKey.get('note')!, key, label: key, plural: key }
}

/** Stable small hash, used to turn ids into art seeds. */
export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export function defaultArt(type: string, id: string): Art | undefined {
  const t = entityType(type)
  if (!t.art) return undefined
  const seed = hash(id) % 100000
  if (type === 'moon') return { kind: 'planet', variant: 'moon', seed }
  if (t.art === 'glyph') return { kind: 'glyph', variant: type, seed, color: t.color }
  if (t.art === 'emblem' || t.art === 'ship' || t.art === 'station') return { kind: t.art, seed, color: t.color }
  return { kind: t.art, seed }
}

export interface RelationKind {
  key: string
  /** "A <label> B" */
  label: string
  /** "B <reverse> A" */
  reverse: string
  color: string
  group: 'Politics' | 'People' | 'Place' | 'Story'
}

const r = (key: string, label: string, reverse: string, color: string, group: RelationKind['group']): RelationKind => ({ key, label, reverse, color, group })

export const RELATION_KINDS: RelationKind[] = [
  r('allied', 'allied with', 'allied with', '#5fb8a6', 'Politics'),
  r('war', 'at war with', 'at war with', '#e0604c', 'Politics'),
  r('rival', 'rival of', 'rival of', '#ef8a5b', 'Politics'),
  r('rules', 'rules', 'ruled by', '#e8c05f', 'Politics'),
  r('vassal', 'vassal of', 'overlord of', '#c9a86a', 'Politics'),
  r('trades', 'trades with', 'trades with', '#5fc0d6', 'Politics'),
  r('member', 'member of', 'has member', '#93a7bd', 'People'),
  r('leads', 'leads', 'led by', '#e8c05f', 'People'),
  r('parent', 'parent of', 'child of', '#e9a0a6', 'People'),
  r('loves', 'loves', 'loved by', '#ea7f9b', 'People'),
  r('hates', 'hates', 'hated by', '#e0604c', 'People'),
  r('owes', 'owes', 'is owed by', '#c58be0', 'People'),
  r('from', 'comes from', 'origin of', '#7cc36a', 'Place'),
  r('based', 'based at', 'base of', '#7fa8f0', 'Place'),
  r('route', 'route to', 'route to', '#8f9bd6', 'Place'),
  r('owns', 'owns', 'owned by', '#d69a6a', 'Place'),
  r('created', 'created', 'created by', '#a8bf5a', 'Story'),
  r('involves', 'involves', 'took part in', '#f0a35e', 'Story'),
  r('causes', 'leads to', 'caused by', '#f2b84b', 'Story'),
  r('related', 'connected to', 'connected to', '#a9a4ba', 'Story'),
]

const relByKey = new Map(RELATION_KINDS.map((k) => [k.key, k]))
export function relationKind(key: string): RelationKind {
  return relByKey.get(key) ?? r(key, key, key, '#a9a4ba', 'Story')
}
