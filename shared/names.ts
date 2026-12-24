/** Made-up names for new things, by entity type. Pass `random` to get the same names every time. */

type Rnd = () => number
const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))]
const words = (s: string) => s.trim().split(/\s+/)
const int = (r: Rnd, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Phonetic families. Mixing starts, middles and ends only within one keeps names sounding related. */
interface Sound {
  start: string[]; mid: string[]; end: string[]
  /** The ends need a vowel before them, so a middle is always used. */
  joined?: boolean
}
const SOUNDS: Sound[] = [
  // open and liquid
  { start: words('ale ara bela cae cali eli ila iso lua mira nere oli ora sela thala uri vale ysa'), mid: words('ri la no ve mi se ra du'), end: words('ne ra lis mar ndra th via on wen ssa ros') },
  // hard and short
  { start: words('bar bre cor dor dra gar gren har kar kel mar os skar tar tor var ver'), mid: words('ga da ve ro ka ti gu'), end: words('ek den dun gast k len rin rok st th vik zan') },
  // soft and long
  { start: words('ami eno hana iru kano mio naru oshi rei sayo suna tomo yuna'), mid: words('ka mi no ra sa ri'), end: words('ko ma no ri ru sa to ya') },
  // dry and hissing
  { start: words('ash esh iss osh quess sar shi thess vesh xan zeph zha'), mid: words('a e i ira ora esi'), end: words('l n r ris sk th x zar shan'), joined: true },
  // broad and round
  { start: words('abo ade bolo dumo eko imo kwe lomo mbe nda obu tamba umo zola'), mid: words('la ne ba ri wa'), end: words('la mbe ndi ra ro we ni') },
]

/** Smooths joins that are hard to say. */
function tidy(s: string): string {
  return s.replace(/([aeiou])\1+/g, '$1').replace(/([^aeiou])\1{2,}/g, '$1$1').replace(/([aeiou]{2})[aeiou]+/g, '$1').replace(/([^aeiouy]{2})[^aeiouy]{2,}/g, '$1')
}
/** Real places, other people's stories and rude accidents that the tables can spell. */
const AVOID = /^(naruto|miramar|verdun|oshima|kanoko|osaka|harare)$|shit|urin|ashol|kum|fuk/i
function word(r: Rnd, longer = 0.4): string {
  for (let tries = 0; ; tries++) {
    const s = pick(r, SOUNDS)
    const made = cap(tidy(pick(r, s.start) + (s.joined || r() < longer ? pick(r, s.mid) : '') + pick(r, s.end)))
    // The limit only matters for a `random` that keeps returning one number.
    if (!AVOID.test(made) || tries > 20) return made
  }
}

const PLACE_WORDS = words('Amber Ash Bright Cinder Cold Copper Far Fallow Glass Grey High Hollow Iron Lantern Long Low March Mourning North Pale Quiet Red Salt Second Silver Slow Still Thorn Winter')
const PLACE_ENDS = words('acre bridge fall field ford gate harbour haven hearth hollow landing march mere mouth reach rest shore stead water well')
const plainPlace = (r: Rnd) => {
  const a = pick(r, PLACE_WORDS), b = pick(r, PLACE_ENDS)
  return a.toLowerCase() === b ? `${a} Landing` : r() < 0.5 ? a + b : `${a} ${cap(b)}`
}
const GREEK = words('Alpha Beta Gamma Delta Epsilon Zeta Theta Kappa Lambda Sigma Tau Omega')
const ROMAN = words('II III IV V VI VII VIII IX')

const GIVEN: string[][] = [
  words('Adaeze Bram Celia Corin Edda Emeric Greta Halvard Ilse Jonas Katrin Lorens Marta Nils Petra Rikard Sigrun Tilda Ulric Wren'),
  words('Amara Chidi Dayo Efua Femi Ime Jabari Kofi Lindiwe Nandi Obi Sade Tendai Thabo Uche Yaa Zuri'),
  words('Aiko Daichi Emi Haruto Jun Kaori Lian Mei Minh Nari Ren Shun Sora Tuan Yuki Zhen'),
  words('Alma Beatriz Caio Dario Elena Fausto Ines Joaquin Lucia Mateo Noemi Oriol Pilar Rafael Teo Violeta'),
  words('Anahit Bahar Cyrus Dilnoza Farid Ilyas Kamran Laleh Mirza Nadia Omid Parisa Rustam Samira Tahir Yasmin'),
  words('Ashwin Charu Devika Gauri Hari Ishan Kavya Leela Manoj Nila Priya Rohan Sanjana Tarun Uma Vikram'),
]
const FAMILY: string[][] = [
  words('Aldane Brandt Calloway Drosk Eklund Falk Harrow Ivers Korrin Lund Marsh Novik Orlov Pryce Radek Stroud Thorne Vass Winter'),
  words('Abara Balogun Diallo Eze Kamara Mensah Mwangi Ndlovu Okafor Okoro Sesay Tembo Zuma'),
  words('Arai Chen Fujita Han Ishida Kwon Linh Mori Nakano Oda Pham Sato Tran Wei'),
  words('Almeida Barros Castellan Duarte Ferro Ibarra Lobo Moreno Quiroga Reyes Salazar Vidal'),
  words('Azari Bekov Daryan Hakimi Karimov Nazari Petrosyan Rahimi Sabet Toktar Zand'),
  words('Achari Bose Chaudhry Desai Iyer Khatri Mehta Nair Rao Sen Varma'),
]

const POWER_KINDS = words('Accord Ascendancy Assembly Commonwealth Compact Concord Consulate Dominion Hegemony League Mandate Protectorate Regency Republic Syndicate Throne Tribunate Union')
const GROUP_ADJ = words('Ashen Blind Borrowed Broken Crooked Even First Gilded Honest Hidden Last Lawful Patient Plain Quiet Second Silent Sleepless Sworn Unpaid')
const GROUP_NOUN = words('Anchor Bell Chain Circle Compass Door Furrow Hand Hour Key Lamp Ledger Mirror Needle Oar Salt Scale Thread Tide Wheel')
const ECONOMY_KINDS = words('Commons Economy Exchange Ledger Market Trade')
const GROUP_KIND = words('Brotherhood Bureau Chapter Collective Company Cooperative Guild Institute Lodge Order Society Union')

const SHIP_ADJ = words('Borrowed Careful Common Deliberate Distant Early Eleventh Forgiving Gentle Honest Idle Late Modest Narrow Ordinary Patient Persistent Reasonable Second Slow Sudden Unlikely Unwritten Weathered')
const SHIP_NOUN = words('Answer Apology Arithmetic Conclusion Courtesy Daylight Departure Doubt Harvest Inheritance Lantern Letter Margin Mercy Objection Opinion Promise Remedy Sparrow Sunday Thunder Tomorrow Weather Witness')
const SHIP_WHOLE = [
  'A Matter of Hours', 'As Agreed in Writing', 'Ask Me in the Morning', 'Before the Rain', 'Better Than Walking', 'By Any Other Road', 'Four Good Reasons',
  'Further Than You Think', 'Home by Another Way', 'If the Weather Holds', 'Leave the Light On', 'Mind the Step', 'More Than Enough', 'Nobody\'s Daughter', 'Nothing to Declare',
  'Pay the Ferryman Later', 'Said the Tide', 'Salt on the Window', 'Someone Has to Go', 'Tell My Sister', 'The Long Way Round', 'What the River Kept', 'While Stocks Last',
]
const SHIP_OF = ['Bride', 'Daughter', 'Heart', 'Lamp', 'Memory', 'Pride', 'Shadow', 'Voice']

const STATION_KINDS = words('Anchorage Beacon Dock Exchange Halt Hub Lock Platform Relay Spindle Station Terminus Waypoint Yard')
const REGION_KINDS = words('Cluster Deep Drift Expanse Fringe Gulf March Marches Margin Reach Shallows Shoals Stretch Verge Wilds')
const PHENOMENA = words('Choir Curtain Eye Furnace Hush Lantern Loom Maw Mirror Orchard Rift Shroud Spiral Stair Tangle Veil Well')

const EVENT_KINDS = words('Accord Armistice Blockade Burning Crossing Exodus Landing Mutiny Reckoning Rising Schism Siege Silence Strike Succession Treaty')
const TIMES = ['Eleven Days', 'Two Moons', 'the Empty Chairs', 'the Long Winter', 'the Open Gates', 'the Paper Crowns', 'the Quiet Guns', 'the Second Sun', 'the Seven Letters', 'the Turned Coats', 'the Wrong Flag', 'Thirty Hours']

const LOCATION_KINDS = words('Arcade Archive Baths Bazaar Cellar Chapel Courtyard Gallery Garden Hall House Kitchens Library Market Observatory Rooms Shaft Stair Vault Works')
const TECH_ADJ = words('Coupled Deep Folded Harmonic Inverse Lattice Null Paired Phase Quiet Resonant Standing Tidal Twin')
const TECH_NOUN = words('Anchor Bridge Cradle Drive Engine Forge Gate Key Lens Loom Mirror Relay Sieve Spindle Thread')
const ARTIFACT_NOUN = words('Bell Blade Bowl Compass Crown Cup Key Lamp Ledger Lens Mask Mirror Needle Ring Seal Stone')
const STORY_NOUN = words('Cartographer Clockmaker Debt Ferryman Inheritance Interpreter Lamplighter Lighthouse Orchard Passenger Pilot Quarantine Stowaway Surveyor Understudy Witness')
const STORY_OF = ['at the Edge of the Map', 'in Winter', 'of Nine Worlds', 'on the Last Boat', 'After Dark', 'Without a Name']

const PEOPLE_ENDS = words('ai ari en eth i im ir ites oi u uun')
const PEOPLE_PLAIN = words('Drifters Gleaners Kindlers Listeners Menders Sleepers Tallow Threaders Walkers Weavers Wicks')

/** "Verrin" from "Verra": a name that can stand before Compact, League and so on. */
const adjective = (r: Rnd) => {
  const w = word(r, 0.25)
  return /[aeiou]$/.test(w) ? w.replace(/[aeiou]+$/, '') + pick(r, ['an', 'ian', 'ine', 'ese']) : r() < 0.4 ? w + pick(r, ['ian', 'ic', 'i']) : w
}
const person = (r: Rnd) => {
  const g = Math.min(GIVEN.length - 1, Math.floor(r() * GIVEN.length))
  // Names travel: a third of people have a family name from elsewhere, and some an invented one.
  const x = r()
  const family = x < 0.5 ? pick(r, FAMILY[g]) : x < 0.8 ? pick(r, pick(r, FAMILY)) : word(r, 0.2)
  return `${pick(r, GIVEN[g])} ${family}`
}

export function suggestName(type: string, random: () => number = Math.random): string {
  const r = random
  const x = r()
  switch (type) {
    case 'world':
      return x < 0.5 ? `The ${word(r)} ${pick(r, REGION_KINDS)}` : `${pick(r, PLACE_WORDS)} ${pick(r, PHENOMENA)}`
    case 'galaxy':
      return x < 0.5 ? `The ${pick(r, PLACE_WORDS)} ${pick(r, ['Wheel', 'Spiral', 'River', 'Crown', 'Whorl'])}` : `${word(r)} Galaxy`
    case 'planet':
      return x < 0.6 ? word(r) : x < 0.75 ? plainPlace(r) : x < 0.9 ? `${word(r, 0.2)} ${pick(r, ROMAN)}` : `${word(r, 0.2)}'s ${pick(r, ['Rest', 'Folly', 'Landing', 'Promise', 'Hope', 'End'])}`
    case 'moon':
      return x < 0.6 ? word(r, 0.1) : x < 0.8 ? `Little ${word(r, 0.1)}` : `${word(r, 0.2)} ${pick(r, ['Minor', 'Beta', 'Secunda'])}`
    case 'star':
      return x < 0.5 ? word(r) : x < 0.8 ? `${pick(r, GREEK)} ${word(r, 0.2)}` : `The ${pick(r, PLACE_WORDS)} ${pick(r, ['Lamp', 'Eye', 'Coal', 'Candle'])}`
    case 'system':
      return x < 0.4 ? word(r) : x < 0.6 ? `${pick(r, GREEK)} ${word(r, 0.2)}` : x < 0.8 ? `${pick(r, ['KV', 'HR', 'TSC', 'GX', 'LN', 'OR'])}-${int(r, 100, 9899)}` : plainPlace(r)
    case 'region':
      return x < 0.5 ? `The ${word(r, 0.2)} ${pick(r, REGION_KINDS)}` : `The ${pick(r, PLACE_WORDS)} ${pick(r, REGION_KINDS)}`
    case 'phenomenon':
      return x < 0.6 ? `The ${pick(r, PLACE_WORDS)} ${pick(r, PHENOMENA)}` : `${word(r, 0.2)}'s ${pick(r, PHENOMENA)}`
    case 'station':
      return x < 0.6 ? `${word(r, 0.2)} ${pick(r, STATION_KINDS)}` : x < 0.85 ? `${pick(r, PLACE_WORDS)} ${pick(r, STATION_KINDS)}` : `${pick(r, STATION_KINDS)} ${int(r, 3, 97)}`
    case 'settlement':
      return x < 0.5 ? plainPlace(r) : x < 0.85 ? word(r) : `${pick(r, ['New', 'Old', 'Upper', 'Port', 'Fort'])} ${word(r, 0.2)}`
    case 'location':
      return x < 0.6 ? `The ${pick(r, PLACE_WORDS)} ${pick(r, LOCATION_KINDS)}` : `${word(r, 0.1)}'s ${pick(r, LOCATION_KINDS)}`
    case 'empire':
      return x < 0.75 ? `${adjective(r)} ${pick(r, POWER_KINDS)}` : `${pick(r, POWER_KINDS)} of ${word(r)}`
    case 'faction':
      return x < 0.55 ? `The ${pick(r, GROUP_ADJ)} ${pick(r, GROUP_NOUN)}` : x < 0.8 ? `${pick(r, GROUP_KIND)} of the ${pick(r, GROUP_NOUN)}` : `${word(r, 0.2)} ${pick(r, GROUP_KIND)}`
    case 'economy':
      return x < 0.6 ? `The ${adjective(r)} ${pick(r, ECONOMY_KINDS)}` : `The ${pick(r, GROUP_ADJ)} ${pick(r, ECONOMY_KINDS)}`
    case 'species':
    case 'culture': {
      if (x < 0.15) return `The ${pick(r, PEOPLE_PLAIN)}`
      return tidy(word(r, 0.3).replace(/[aeiou]+$/, '') + pick(r, PEOPLE_ENDS))
    }
    case 'character':
      return x < 0.92 ? person(r) : word(r)
    case 'ship':
      return x < 0.55 ? `${pick(r, SHIP_ADJ)} ${pick(r, SHIP_NOUN)}` : x < 0.85 ? pick(r, SHIP_WHOLE) : `${pick(r, SHIP_OF)} of ${word(r, 0.2)}`
    case 'technology':
      return x < 0.7 ? `${pick(r, TECH_ADJ)} ${pick(r, TECH_NOUN)}` : `${word(r, 0.1)} ${pick(r, TECH_NOUN)}`
    case 'artifact':
      return x < 0.6 ? `The ${pick(r, ARTIFACT_NOUN)} of ${word(r)}` : `The ${pick(r, GROUP_ADJ)} ${pick(r, ARTIFACT_NOUN)}`
    case 'event':
      return x < 0.6 ? `The ${word(r, 0.2)} ${pick(r, EVENT_KINDS)}` : `The ${pick(r, EVENT_KINDS)} of ${pick(r, TIMES)}`
    case 'era':
      return x < 0.6 ? `The ${pick(r, GROUP_ADJ)} Age` : `The Age of ${word(r)}`
    case 'story':
      return x < 0.5 ? `The ${pick(r, STORY_NOUN)} ${pick(r, STORY_OF)}` : `The ${pick(r, GROUP_ADJ)} ${pick(r, STORY_NOUN)}`
    default:
      return x < 0.5 ? word(r) : plainPlace(r)
  }
}
