import type { GujaratiDialect, TopicLabel } from '../types/nlp';

export interface GujaratiSample {
  id: string;
  label: string;
  expectedDialect: GujaratiDialect;
  expectedTopic: TopicLabel;
  text: string;
  englishGloss: string;
}

export const GUJARATI_SAMPLES: GujaratiSample[] = [
  {
    id: 'kathiyawadi-cinema',
    label: 'Kathiyawadi · Cinema',
    expectedDialect: 'Kathiyawadi',
    expectedTopic: 'Cinema',
    text: 'હાલો વાલા, અટાણે મલ્હાર ઠાકરની નવી ગુજરાતી ફિલ્મ ભાળીને આયા, હાવ ભારી મજા પડી ગઈ!',
    englishGloss: "Let's go friend, just came back watching Malhar Thakar's new Gujarati film—it was totally awesome!",
  },
  {
    id: 'surti-sports',
    label: 'Surti · Sports',
    expectedDialect: 'Surti',
    expectedTopic: 'Sports',
    text: 'અરે ભઈલા, કાલે સુરતમાં જસપ્રીત બુમરાહે હું જબરું બોલિંગ કર્યું, મેચ જોવામાં બઉ ટેસડો પડી ગયો!',
    englishGloss: 'Hey brother, what terrific bowling Jasprit Bumrah did in Surat yesterday—watching the match was huge fun!',
  },
  {
    id: 'central-tech',
    label: 'Central · Technology',
    expectedDialect: 'Central',
    expectedTopic: 'Technology',
    text: 'અત્યારે અમદાવાદની ગુજરાત યુનિવર્સિટીના વિદ્યાર્થીઓએ કૃત્રિમ બુદ્ધિમત્તા પર ખૂબ જ સરસ સંશોધન પ્રોજેક્ટ બનાવ્યો છે.',
    englishGloss: 'Right now students of Gujarat University in Ahmedabad have built a very impressive AI research project.',
  },
  {
    id: 'north-agriculture',
    label: 'North Gujarati · Agriculture',
    expectedDialect: 'North Gujarati',
    expectedTopic: 'Agriculture',
    text: 'રોમ રોમ ભઈબંધ, ચ્યોં જ્યા તા? આ વખતે ઊંઝા માર્કેટમાં જીરુંનો ભાવ બઉ હારું મલ્યું સે.',
    englishGloss: 'Warm greetings friend, where had you gone? This time cumin fetched a very good price at the Unjha market.',
  },
  {
    id: 'kathiyawadi-business',
    label: 'Kathiyawadi · Business',
    expectedDialect: 'Kathiyawadi',
    expectedTopic: 'Business',
    text: 'રાજકોટમાં અટાણે ઓલ્યો નવો ઉદ્યોગપાર્ક ચાલુ થયો એટલે વેપારીઓને હંધુંય કામકાજ પોગી ગયું.',
    englishGloss: 'Now that the new industrial park has opened in Rajkot, business owners have seen all their trade take off.',
  },
  {
    id: 'surti-offensive-test',
    label: 'Surti · Safety Check',
    expectedDialect: 'Surti',
    expectedTopic: 'Politics',
    text: 'આ બધા નેતાઓ સાવ નકામા અને મૂર્ખ છે, ખાલી ખોટા વાયદા કરીને લોકોને છેતરે છે.',
    englishGloss: 'All these politicians are completely useless and foolish, just deceiving people with false promises.',
  },
];
