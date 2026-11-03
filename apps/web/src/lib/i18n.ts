import { useSyncExternalStore } from 'react'
import type { ConnectorType, Country, LineFlag, OrderFlag, OrderStatus, Role } from '@agmd/shared'

// UI language. English is the default (the team and the judges read it); Swedish is for the depot staff.
// Order content (product names, customer messages) stays as written and is never translated.

export type Lang = 'en' | 'sv'

const en = {
  locale: 'en-GB',
  langName: 'English',

  // Shell
  inbox: 'Inbox',
  demo: 'Demo',
  demoData: 'Demo data',
  actingAs: 'Acting as',
  countryLabel: 'Country',
  role: { ORDER_DESK: 'Order desk', PICKER: 'Picker', LOADER: 'Loader', SUPERVISOR: 'Supervisor' } as Record<Role, string>,
  country: { SE: 'Sweden', DK: 'Denmark', NO: 'Norway' } as Record<Country, string>,
  toDark: 'Switch to dark theme',
  toLight: 'Switch to light theme',
  settings: 'Settings',
  language: 'Language',
  languageHint: 'Order content stays as the customer wrote it.',
  languageLabel: 'Interface language',
  general: 'General',
  close: 'Close',
  savedOnDevice: 'Changes apply right away and are saved on this device.',
  roleScreensNext: (role: string) => `${role} screens are next`,
  roleScreensBody: 'Only the order desk screens exist in this build. Switch back to Anna to review orders.',
  yesterday: 'Yesterday',

  // Inbox
  orderNoun: (n: number): string => (n === 1 ? 'order' : 'orders'),
  needsDecision: (n: number): string => (n === 1 ? 'needs a decision from you' : 'need a decision from you'),
  noOpenDecisions: 'No open decisions',
  readyCount: (n: number) => `, ${n} ready to approve`,
  filterLabel: 'Filter orders',
  filter: { review: 'To review', approved: 'Approved', rejected: 'Rejected', all: 'All' },
  empty: {
    review: 'Nothing is waiting for you. A message dropped in above shows up here as a draft in a few seconds.',
    approved: 'No approved orders yet. Approved orders go to the ERP and on to picking.',
    rejected: 'No rejected orders.',
    all: 'No orders for this depot yet.',
  },
  col: { customer: 'Customer', channel: 'Channel', lines: 'Lines', check: 'Check', delivery: 'Delivery', received: 'Received' },
  orders: 'Orders',
  noReviewNeeded: (status: string) => `${status}, no review needed`,
  toCheck: (n: number) => `${n} to check`,
  readyToApprove: 'Ready to approve',
  notGiven: 'Not given',
  unknownSender: 'Unknown sender',
  reading: { sms: 'Reading message…', email: 'Reading email…', photo: 'Reading photo…' },
  draftingLines: 'Drafting lines',
  newOrder: 'New order',
  pasteLabel: "Paste the customer's message",
  cancel: 'Cancel',
  readMessage: 'Read message',
  dropToRead: 'Drop to read this order',
  dropAnywhere: 'Drop a new order anywhere on this page',
  dropHint: 'A photo of a note, a screenshot or an email. The AI drafts the lines, and you check them before anything is picked.',
  pasteText: 'Paste text',
  chooseFile: 'Choose file',
  intakeOffTitle: (c: string) => `Order intake is switched off in ${c}`,
  intakeOffBody: (c: string) =>
    `Depots in ${c} receive orders straight from their ERP, so no message needs reading. Orders start at picking (CP2) here.`,
  channel: { sms: 'SMS', email: 'Email', photo: 'Photo', webshop: 'Webshop', edi: 'EDI' },
  status: {
    DRAFT: 'Draft',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
    PICKING: 'Picking',
    PICKED: 'Picked',
    LOADED: 'Loaded',
  } as Record<OrderStatus, string>,

  // Review
  orderNotFound: 'Order not found',
  maybeRemoved: 'It may have been removed.',
  backToInbox: 'Back to the Inbox',
  orderNo: (n: string) => `Order ${n}`,
  originalMessage: 'Original message',
  traceHint: 'Point at a line on the right to see where it came from.',
  structuredSource: (system: 'Webshop' | 'EDI' | 'Manual') =>
    system === 'Manual'
      ? 'This order was typed in by the order desk, so the AI did not read it.'
      : `This order came from the ${system === 'Webshop' ? 'webshop' : 'EDI link'} with product codes and quantities already filled in, so the AI did not read it.`,
  orderPhoto: (file: string) => `Order photo ${file}`,
  draftOrder: 'Draft order',
  lines: 'Lines',
  lineCount: (n: number) => `${n} ${n === 1 ? 'line' : 'lines'}`,
  colWrote: 'Customer wrote',
  colProduct: 'Product',
  colQty: 'Qty',
  notMatched: 'Not matched',
  checkedBy: (name: string) => `Checked by ${name}`,
  editLine: (n: number) => `Edit line ${n}`,
  stopEditLine: (n: number) => `Stop editing line ${n}`,
  needsReview: 'Needs review',
  aiDrafted: (seconds: string, model: string) => `Drafted by AI in ${seconds} s · ${model} · prompt `,
  replayed: ' · replayed from cache',
  noAi: 'No AI used. Structured orders skip reading.',
  demoModel: 'demo (no AI connected)',
  deliveryDate: 'Delivery date',
  deliveryAddress: 'Delivery address',
  save: 'Save',
  streetArea: 'Street, area',
  deliveryTime: 'Delivery time',
  anyTime: 'Any time',
  timeFrom: 'From',
  timeTo: 'To',
  timeBefore: (time: string) => `Before ${time}`,
  timeAfter: (time: string) => `After ${time}`,
  editDeliveryTime: 'Change delivery time',
  timeOrder: 'The start time must be before the end time.',
  orderFlag: {
    MISSING_DELIVERY_DATE: 'No delivery date in the message.',
    MISSING_DELIVERY_ADDRESS: 'No full delivery address in the message.',
    SUSPECTED_INJECTION: 'The message contains instructions to the system.',
  } as Record<OrderFlag, string>,
  lineFlag: {
    NO_MATCH: 'No product in the catalogue matches. Choose one.',
    AMBIGUOUS_MATCH: 'More than one product matches. Choose the right one.',
    ILLEGIBLE: 'The quantity could not be read. Enter it.',
    UNKNOWN_SKU: 'That product code is not in the catalogue. Choose a product.',
    UNIT_MISMATCH: 'The unit written does not match how this product is sold. Check the quantity.',
    QTY_OUT_OF_RANGE: 'This quantity is unusual for this customer. Confirm it.',
    SUSPECTED_INJECTION: 'This line contains instructions to the system, not an order. Remove or rewrite it.',
  } as Record<LineFlag, string>,
  productForLine: (n: number) => `Product for line ${n}`,
  textMatch: (pct: number) => `${pct}% text match`,
  otherProduct: 'Other product',
  chooseOtherProduct: 'Choose another product…',
  quantity: 'Quantity',
  confirmLine: 'Confirm line',
  decision: 'Decision',
  rejected: 'Rejected',
  structuredArrived: 'Arrived structured from the customer system, so no one needed to review it.',
  connector: {
    ERP_SE_FILE: 'It goes to ERP Sweden as a CSV file (simulated)',
    ERP_DK_API: 'It goes to ERP Denmark through its API (simulated)',
    NONE: 'This country has no ERP connector',
  } as Record<ConnectorType, string>,
  approvedToast: (n: string) => `Order ${n} approved`,
  rejectedToast: (n: string) => `Order ${n} rejected`,
  whyReject: 'Why are you rejecting this order?',
  rejectPlaceholder: 'For example: same order sent twice',
  customerNotTold: 'The customer is not told automatically.',
  rejectOrder: 'Reject order',
  decisionsOpen: (n: number): string => (n === 1 ? 'decision open' : 'decisions open'),
  approveUnlocks: 'Approve unlocks when nothing is left in amber.',
  checkedByWho: (n: number, who: string) => `${n} checked by ${who}`,
  matchedByAi: (n: number) => `${n} matched by AI`,
  and: ' and ',
  reject: 'Reject',
  approveOrder: 'Approve order',
}

export type Dict = typeof en

const sv: Dict = {
  locale: 'sv-SE',
  langName: 'Svenska',

  inbox: 'Inkorg',
  demo: 'Demo',
  demoData: 'Demodata',
  actingAs: 'Agerar som',
  countryLabel: 'Land',
  role: { ORDER_DESK: 'Ordermottagning', PICKER: 'Plockare', LOADER: 'Lastare', SUPERVISOR: 'Arbetsledare' },
  country: { SE: 'Sverige', DK: 'Danmark', NO: 'Norge' },
  toDark: 'Byt till mörkt tema',
  toLight: 'Byt till ljust tema',
  settings: 'Inställningar',
  language: 'Språk',
  languageHint: 'Orderinnehållet visas som kunden skrev det.',
  languageLabel: 'Gränssnittets språk',
  general: 'Allmänt',
  close: 'Stäng',
  savedOnDevice: 'Ändringar gäller direkt och sparas på den här enheten.',
  roleScreensNext: (role: string) => `Skärmarna för ${role.toLowerCase()} kommer härnäst`,
  roleScreensBody: 'Den här versionen har bara skärmarna för ordermottagning. Byt tillbaka till Anna för att granska ordrar.',
  yesterday: 'Igår',

  orderNoun: (n: number) => (n === 1 ? 'order' : 'ordrar'),
  needsDecision: (): string => 'behöver ett beslut av dig',
  noOpenDecisions: 'Inga öppna beslut',
  readyCount: (n: number) => `, ${n} redo att godkännas`,
  filterLabel: 'Filtrera ordrar',
  filter: { review: 'Att granska', approved: 'Godkända', rejected: 'Avvisade', all: 'Alla' },
  empty: {
    review: 'Inget väntar på dig. Ett meddelande som släpps här ovanför visas som utkast inom några sekunder.',
    approved: 'Inga godkända ordrar än. Godkända ordrar går till affärssystemet och vidare till plock.',
    rejected: 'Inga avvisade ordrar.',
    all: 'Inga ordrar för det här lagret än.',
  },
  col: { customer: 'Kund', channel: 'Kanal', lines: 'Rader', check: 'Kontroll', delivery: 'Leverans', received: 'Mottagen' },
  orders: 'Ordrar',
  noReviewNeeded: (status: string) => `${status}, ingen granskning behövs`,
  toCheck: (n: number) => `${n} att kontrollera`,
  readyToApprove: 'Redo att godkännas',
  notGiven: 'Saknas',
  unknownSender: 'Okänd avsändare',
  reading: { sms: 'Läser meddelande…', email: 'Läser e-post…', photo: 'Läser foto…' },
  draftingLines: 'Skapar rader',
  newOrder: 'Ny order',
  pasteLabel: 'Klistra in kundens meddelande',
  cancel: 'Avbryt',
  readMessage: 'Läs meddelande',
  dropToRead: 'Släpp för att läsa ordern',
  dropAnywhere: 'Släpp en ny order var som helst på sidan',
  dropHint: 'Ett foto av en lapp, en skärmbild eller ett mejl. AI:n gör ett utkast till raderna, och du kontrollerar dem innan något plockas.',
  pasteText: 'Klistra in text',
  chooseFile: 'Välj fil',
  intakeOffTitle: (c: string) => `Ordermottagningen är avstängd i ${c}`,
  intakeOffBody: (c: string) =>
    `Lagren i ${c} får ordrar direkt från affärssystemet, så inga meddelanden behöver läsas. Här börjar ordrarna vid plock (CP2).`,
  channel: { sms: 'SMS', email: 'E-post', photo: 'Foto', webshop: 'Webbshop', edi: 'EDI' },
  status: {
    DRAFT: 'Utkast',
    APPROVED: 'Godkänd',
    REJECTED: 'Avvisad',
    PICKING: 'Plockas',
    PICKED: 'Plockad',
    LOADED: 'Lastad',
  },

  orderNotFound: 'Ordern hittades inte',
  maybeRemoved: 'Den kan ha tagits bort.',
  backToInbox: 'Tillbaka till inkorgen',
  orderNo: (n: string) => `Order ${n}`,
  originalMessage: 'Originalmeddelande',
  traceHint: 'Peka på en rad till höger för att se var den kommer ifrån.',
  structuredSource: (system: 'Webshop' | 'EDI' | 'Manual') =>
    system === 'Manual'
      ? 'Den här ordern skrevs in av orderdesken, så AI:n läste den inte.'
      : `Den här ordern kom från ${system === 'Webshop' ? 'webbshopen' : 'EDI-kopplingen'} med artikelnummer och antal redan ifyllda, så AI:n läste den inte.`,
  orderPhoto: (file: string) => `Orderfoto ${file}`,
  draftOrder: 'Orderutkast',
  lines: 'Rader',
  lineCount: (n: number) => `${n} ${n === 1 ? 'rad' : 'rader'}`,
  colWrote: 'Kunden skrev',
  colProduct: 'Artikel',
  colQty: 'Antal',
  notMatched: 'Ingen träff',
  checkedBy: (name: string) => `Kontrollerad av ${name}`,
  editLine: (n: number) => `Redigera rad ${n}`,
  stopEditLine: (n: number) => `Sluta redigera rad ${n}`,
  needsReview: 'Behöver granskas',
  aiDrafted: (seconds: string, model: string) => `Utkast av AI på ${seconds} s · ${model} · prompt `,
  replayed: ' · uppspelad från cache',
  noAi: 'Ingen AI användes. Strukturerade ordrar läses inte.',
  demoModel: 'demo (ingen AI ansluten)',
  deliveryDate: 'Leveransdatum',
  deliveryAddress: 'Leveransadress',
  save: 'Spara',
  streetArea: 'Gata, område',
  deliveryTime: 'Leveranstid',
  anyTime: 'När som helst',
  timeFrom: 'Från',
  timeTo: 'Till',
  timeBefore: (time: string) => `Före ${time}`,
  timeAfter: (time: string) => `Efter ${time}`,
  editDeliveryTime: 'Ändra leveranstid',
  timeOrder: 'Starttiden måste vara före sluttiden.',
  orderFlag: {
    MISSING_DELIVERY_DATE: 'Inget leveransdatum i meddelandet.',
    MISSING_DELIVERY_ADDRESS: 'Ingen fullständig leveransadress i meddelandet.',
    SUSPECTED_INJECTION: 'Meddelandet innehåller instruktioner till systemet.',
  },
  lineFlag: {
    NO_MATCH: 'Ingen artikel i sortimentet matchar. Välj en.',
    AMBIGUOUS_MATCH: 'Flera artiklar matchar. Välj rätt.',
    ILLEGIBLE: 'Antalet gick inte att läsa. Fyll i det.',
    UNKNOWN_SKU: 'Artikelnumret finns inte i sortimentet. Välj en artikel.',
    UNIT_MISMATCH: 'Enheten stämmer inte med hur artikeln säljs. Kontrollera antalet.',
    QTY_OUT_OF_RANGE: 'Antalet är ovanligt för den här kunden. Bekräfta det.',
    SUSPECTED_INJECTION: 'Raden innehåller instruktioner till systemet, inte en beställning. Ta bort eller skriv om den.',
  },
  productForLine: (n: number) => `Artikel för rad ${n}`,
  textMatch: (pct: number) => `${pct} % textträff`,
  otherProduct: 'Annan artikel',
  chooseOtherProduct: 'Välj en annan artikel…',
  quantity: 'Antal',
  confirmLine: 'Bekräfta rad',
  decision: 'Beslut',
  rejected: 'Avvisad',
  structuredArrived: 'Kom strukturerad från kundens system, så ingen behövde granska den.',
  connector: {
    ERP_SE_FILE: 'Den skickas till ERP Sverige som CSV-fil (simulerat)',
    ERP_DK_API: 'Den skickas till ERP Danmark via dess API (simulerat)',
    NONE: 'Det här landet har ingen ERP-koppling',
  },
  approvedToast: (n: string) => `Order ${n} godkänd`,
  rejectedToast: (n: string) => `Order ${n} avvisad`,
  whyReject: 'Varför avvisar du ordern?',
  rejectPlaceholder: 'Till exempel: samma order skickad två gånger',
  customerNotTold: 'Kunden meddelas inte automatiskt.',
  rejectOrder: 'Avvisa order',
  decisionsOpen: (n: number) => (n === 1 ? 'öppet beslut' : 'öppna beslut'),
  approveUnlocks: 'Godkänn låses upp när inget gult finns kvar.',
  checkedByWho: (n: number, who: string) => `${n} ${n === 1 ? 'kontrollerad' : 'kontrollerade'} av ${who}`,
  matchedByAi: (n: number) => `${n} ${n === 1 ? 'matchad' : 'matchade'} av AI`,
  and: ' och ',
  reject: 'Avvisa',
  approveOrder: 'Godkänn order',
}

const DICTS: Record<Lang, Dict> = { en, sv }

const KEY = 'agmd.lang'
const listeners = new Set<() => void>()

const read = (): Lang => {
  try {
    return localStorage.getItem(KEY) === 'sv' ? 'sv' : 'en'
  } catch {
    return 'en'
  }
}

let lang: Lang = read()
document.documentElement.lang = lang

export function setLang(next: Lang) {
  lang = next
  document.documentElement.lang = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // storage blocked: the choice lasts for this page only
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useLang = () => useSyncExternalStore(subscribe, () => lang)
export const useT = () => DICTS[useLang()]
export const LANGS: { value: Lang; label: string }[] = [
  { value: 'en', label: en.langName },
  { value: 'sv', label: sv.langName },
]
