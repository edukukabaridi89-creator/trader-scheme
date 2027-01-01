/**
 * Turns everyday wording and small spelling mistakes into the words the bot reader knows.
 * "i wana put 1 dolar and dubble when i loose" -> "... stake 1 dollar ... martingale x2"
 */
const VOCABULARY = [
    'volatility', 'martingale', 'dalembert', 'stake', 'profit', 'target', 'over', 'under', 'even', 'odd', 'differs', 'matches', 'rise', 'fall',
    'ticks', 'digit', 'recover', 'recovery', 'market', 'switch', 'change', 'double', 'triple', 'every', 'wait', 'loss', 'lose', 'stop', 'take', 'dollar', 'dollars',
];
// ordinary words that sit one letter away from the vocabulary and must be left alone
const LEAVE = new Set(
    ('ever oven eve one owe off add old our out site side sure rate ride rose risk nice tall fail full fell call all ball wall fill state stack stale steak stay star step shop ship post past last lost lose loose host most cost more move love live life line like time times tick trick stick click pick make made take taken fake cake lake wake want went with went what when then than that this them they there these those ' +
        'have has had from just only also some after before much many does done dont will would could should start target over under even every each never again about into onto upon your you the and but for not can get got put use new now how why who which where while still keep kept hit run bot set its market').split(' ')
);
const FIXES: Record<string, string> = {
    stak: 'stake', stke: 'stake', loosing: 'losing', loos: 'lose', loose: 'lose', looses: 'loses', ovr: 'over', ova: 'over', undr: 'under', unda: 'under', evn: 'even',
    vol: 'vol', volatility: 'volatility', volality: 'volatility', volotility: 'volatility', martingel: 'martingale', matingale: 'martingale', martgale: 'martingale',
    mg: 'martingale', tikes: 'ticks', tik: 'tick', tiks: 'ticks', dolar: 'dollar', dolars: 'dollars', proft: 'profit', prophet: 'profit', dubble: 'double', doble: 'double',
    wana: 'wanna', pls: '', plz: '', please: '',
};

/** Edit distance where swapping two neighbouring letters counts as one mistake. */
const distance = (a: string, b: string) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++) {
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
    return d[a.length][b.length];
};

const spell = (word: string) => {
    if (word in FIXES) return FIXES[word];
    if (word.length < 4 || LEAVE.has(word) || VOCABULARY.includes(word)) return word;
    const allowed = word.length >= 8 ? 2 : 1;
    const near = VOCABULARY.filter(v => v.length >= 4 && v[0] === word[0] && distance(word, v) <= allowed).sort((a, b) => distance(word, a) - distance(word, b));
    return near[0] ?? word;
};

const N = '\\$?\\s*(\\d+(?:\\.\\d+)?)(?:\\s*(?:dollars?|usd|bucks))?';
const LOSING = '(?:lose|loses|losing|lost|loss)';
const NOT = "(?:don'?t|do not|never|no)";
/** Plain ways of saying things, most specific first. */
const PHRASES: [RegExp, string][] = [
    // stop loss: "i don't want to lose more than 20", "if i lose 20 stop"
    [new RegExp(`\\b(?:i\\s+)?${NOT}\\s+(?:want\\s+(?:to\\s+)?|wanna\\s+|let\\s+(?:me|it)\\s+)?lose\\s+(?:more\\s+than|above|over|past)\\s+${N}`, 'g'), ' stop loss $1 '],
    [new RegExp(`\\bif\\s+(?:i|it)\\s+${LOSING}\\s+${N}\\s*,?\\s*(?:then\\s+)?stop(?:\\s+(?:it|the bot))?\\b`, 'g'), ' stop loss $1 '],
    [new RegExp(`\\b(?:maximum|max|the most)\\s+(?:i\\s+can\\s+)?lose\\s*(?:is|=)?\\s*${N}`, 'g'), ' stop loss $1 '],
    // take profit: "i want to make 10", "stop when i get 10"
    [new RegExp(`\\b(?:i\\s+)?(?:want|wanna|need|would like|aim)\\s+(?:to\\s+)?(?:make|get|win|earn|gain|profit)\\s+(?:a\\s+profit\\s+of\\s+)?${N}(?:\\s+(?:in\\s+)?profit)?`, 'g'), ' take profit $1 '],
    [new RegExp(`\\b(?:stop|close)\\s+(?:it\\s+)?(?:when|once|after|if)\\s+(?:i\\s+|it\\s+)?(?:get|gets|got|earn|earns|gain|gains)\\s+${N}`, 'g'), ' take profit $1 '],
    // stake: "start with 1", "put 2 dollars", "use 0.5"
    [new RegExp(`\\b(?:start(?:ing)?\\s+(?:with|at|from)|begin\\s+with|put(?:ting)?|use|using|bet|invest)\\s+${N}(?!\\s*(?:ticks?|x\\b|times))`, 'g'), ' stake $1 '],
    // martingale
    [new RegExp(`\\b(?:double|x\\s*2|times\\s*2|2\\s*x)\\s+(?:the\\s+(?:stake|money|amount)\\s+)?(?:when|after|if|on)\\s+(?:i\\s+|it\\s+|a\\s+|every\\s+|each\\s+)?${LOSING}\\b`, 'g'), ' martingale x2 '],
    [new RegExp(`\\b(?:when|after|if|on)\\s+(?:i\\s+|it\\s+|a\\s+|every\\s+|each\\s+)?${LOSING}\\s*,?\\s*(?:then\\s+)?double(?:\\s+(?:it|the\\s+(?:stake|money|amount)))?\\b`, 'g'), ' martingale x2 '],
    [/\b(?:increase|raise|recover with) (?:the )?stake (?:when|after|if|on) (?:i |it |a )?(?:lose|loses|loss)\b/g, ' martingale '],
    // trade types
    [/\b(?:bigger|more|greater|higher) (?:than )?(?=\d\b(?!\s*(?:dollars?|usd)))/g, ' over '],
    [/\b(?:smaller|lesser|less|lower) (?:than )?(?=\d\b(?!\s*(?:dollars?|usd)))/g, ' under '],
    [/\b(?:go(?:es|ing)? up|market up|upwards?)\b/g, ' rise '],
    [/\b(?:go(?:es|ing)? down|market down|downwards?)\b/g, ' fall '],
    [/\b(?:not equal to|not the (?:same|digit) as)\s*(?=\d)/g, ' differs '],
];

export const tidy = (raw: string): string => {
    let t = raw.toLowerCase().replace(/[’]/g, "'");
    t = t.replace(/\b(tp|sl|stake|vol|volatility|over|under|martingale)(\d)/g, '$1 $2'); // "sl20", "over3"
    t = t.replace(/[a-z]+/g, w => spell(w));
    for (const [re, to] of PHRASES) t = t.replace(re, to);
    return t;
};

/** "anything", "you choose", "i don't know": the user wants a sensible value picked for them. */
export const UNSURE = /^\s*(?:any(?:thing)?(?: is (?:ok|fine))?|whatever|you (?:choose|pick|decide)|(?:i )?(?:don'?t|do not) know|idk|not sure|default|recommended|up to you|help me)\b/i;
/** "do the rest for me": fill in everything that is still missing. */
export const FINISH = /\b(?:(?:do|fill|choose|pick|set) (?:the )?(?:rest|everything|others?)|just (?:make|create|build) it|you (?:choose|pick|decide) (?:the rest|everything))\b/i;
