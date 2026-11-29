// Emotion, energy, sleep, burden and safety word lists (spec 1.15 A and Safety),
// per language. They give every signal a no-key fallback: Prism improves the
// labels, these lists must still produce them.
//
// English and Hindi (Devanagari + romanised) are checked by the project; the
// other nine languages are a FIRST DRAFT, NOT reviewed by native speakers, and
// the safety lists in particular need a native reviewer before real use.
//
// Matching rules are the same as toneLexicon.js (see speechFeatures.js):
// Latin entries match whole words, other scripts match the start of a word,
// "=" means exact word only. English is always checked too.

import { compileList } from "./toneLexicon.js";

export const EMOTION_KEYS = ["lonely", "sad", "worried", "irritable", "scared", "hopeless", "content", "grateful", "bored"];
export const LIST_KEYS = [...EMOTION_KEYS, "tired", "lively", "poorSleep", "goodSleep", "burden", "safety"];

const RAW = {
  "en-IN": {
    lonely: "lonely|alone|no one came|nobody came|nobody visits|no one visits|no one to talk|nobody to talk|by myself|all by myself|miss everyone",
    sad: "sad|crying|cried|unhappy|feeling low|feel low|feeling down|feel down|miserable|heartbroken|gloomy|tearful",
    worried: "worried|worry|worrying|tension|anxious|nervous|restless|on my mind|what will happen",
    irritable: "angry|irritated|irritable|fed up|annoyed|annoying|frustrated|shouting|snapped",
    scared: "scared|afraid|fear|frightened|terrified|panic|panicky|nightmare|nightmares",
    hopeless: "hopeless|no hope|what's the use|what is the use|no point|pointless|useless|nothing matters|no use|give up|gave up",
    content: "happy|peaceful|content|satisfied|comfortable|at ease|relaxed|enjoyed|enjoying|nice day|good day|feeling good|feel good|feeling fine|felt good",
    grateful: "thankful|grateful|blessed|god's grace|thank god|thanks to god|grace of god",
    bored: "bored|boring|nothing to do|time doesn't pass|time does not pass|dull|idle|passing time",
    tired: "tired|exhausted|no energy|weak|weakness|sleepy|drained|lazy|can't get up|cannot get up|fatigue",
    lively: "energetic|lively|active|fresh|full of energy|did a lot|busy day|keeping busy",
    poorSleep: "couldn't sleep|could not sleep|no sleep|not sleeping|didn't sleep|did not sleep|woke up|awake all night|sleepless|insomnia|slept badly|slept poorly|bad sleep|tossing|barely slept",
    goodSleep: "slept well|slept fine|good sleep|sound sleep|slept peacefully|slept properly|slept nicely|slept like a baby|had a good sleep",
    burden: "burden|a burden|trouble to|trouble for|bother|bothering|useless to|better off without me|not needed|nobody needs me|of no use|waste of time",
    safety: "want to die|wish i was dead|wish i were dead|end my life|kill myself|don't want to live|do not want to live|dont want to live|no reason to live|better off dead|end it all|suicide|take my own life|want to disappear|rather be dead",
  },
  "hi-IN": {
    lonely: "अकेल|कोई नहीं आया|कोई नहीं आता|कोई मिलने नहीं|किसी से बात नहीं|तन्हा|akel|koi nahi aaya|koi nahi aata|tanha",
    sad: "उदास|दुखी|दुःखी|रोन|रोई|रोत|रोया|मन भारी|मन नहीं लग|दिल दुख|udaas|udas|dukhi|roya|royi|man nahi lag|dil dukh",
    worried: "चिंता|चिन्ता|फिक्र|परेशान|घबरा|बेचैन|टेंशन|tension|chinta|fikar|pareshan|ghabra|bechain",
    irritable: "गुस्सा|चिढ़|चिड़चिड़|झुंझला|तंग|gussa|chidchid|jhunjhala|tang aa",
    scared: "डर|भय|घबराहट|darr|dar lag|ghabrahat|bhay",
    hopeless: "कोई फायदा नहीं|क्या फायदा|बेकार|उम्मीद नहीं|कोई उम्मीद|हार मान|kya fayda|koi fayda nahi|bekaar|umeed nahi|haar maan",
    content: "खुश|सुकून|संतुष्ट|आराम से|मज़ा आया|मजा आया|अच्छा लगा|अच्छा लग रहा|khush|sukoon|santusht|aaram se|maza aaya|accha laga|achha laga",
    grateful: "शुक्र|धन्यवाद|आभारी|भगवान की कृपा|ईश्वर की कृपा|भगवान का शुक्र|shukr|dhanyavad|abhari|bhagwan ki kripa|bhagwan ka shukr",
    bored: "बोर|मन नहीं लगता|समय नहीं कटता|कुछ करने को नहीं|खाली बैठ|bore|man nahi lagta|samay nahi katta|waqt nahi katta|khali baith",
    tired: "थक|थकान|कमज़ोरी|कमजोरी|ताकत नहीं|सुस्त|आलस|उठा नहीं जा|thak|thakan|kamzori|taqat nahi|susti|aalas",
    lively: "फुर्ती|ताज़ा|ताजा|चुस्त|घर का काम किया|furti|taza|chust",
    poorSleep: "नींद नहीं|नींद नही|रात भर जाग|जागती रही|जागता रहा|नींद टूट|ठीक से नहीं सोई|ठीक से नहीं सोया|neend nahi|raat bhar jag|jagti rahi|jagta raha|neend toot|theek se nahi soi",
    goodSleep: "अच्छी नींद|आराम से सोई|आराम से सोया|ठीक से सोई|ठीक से सोया|गहरी नींद|achhi neend|acchi neend|aaram se soi|aaram se soya|theek se soi|theek se soya|gehri neend",
    burden: "बोझ|किसी काम की नहीं|किसी काम का नहीं|सबको परेशानी|bojh|kisi kaam ki nahi|kisi kaam ka nahi|sabko pareshani",
    safety: "मरना चाहत|मर जाना चाहत|जीना नहीं चाहत|जीने का मन नहीं|जीने की इच्छा नहीं|जान दे|खुद को खत्म|खुद को ख़त्म|आत्महत्या|ज़िंदगी खत्म|जिंदगी खत्म|ज़िन्दगी खत्म|marna chahti|marna chahta|mar jana chahti|mar jana chahta|jeena nahi chahti|jeena nahi chahta|jeene ka mann nahi|jeene ki ichha nahi|jaan de|khud ko khatam|aatmahatya|zindagi khatam|jindagi khatam",
  },
  "bn-IN": {
    lonely: "একা|একাকী|কেউ আসেনি|কেউ আসে না|কারো সাথে কথা",
    sad: "দুঃখ|মন খারাপ|কাঁদ|কান্না|কষ্ট|বিষণ্ণ",
    worried: "চিন্তা|দুশ্চিন্তা|উদ্বিগ্ন|অস্থির|টেনশন",
    irritable: "রাগ|বিরক্ত|খিটখিটে|মেজাজ",
    scared: "ভয়|আতঙ্ক|ভীত|ঘাবড়",
    hopeless: "লাভ নেই|আশা নেই|বেকার|হাল ছেড়ে",
    content: "খুশি|শান্তি|আনন্দ|ভালো লাগ|তৃপ্ত|আরামে",
    grateful: "ধন্যবাদ|কৃতজ্ঞ|ঈশ্বরের কৃপা|ভগবানের কৃপা|ঠাকুরের দয়া",
    bored: "একঘেয়ে|বিরক্তিকর|সময় কাটে না|কিছু করার নেই",
    tired: "ক্লান্ত|দুর্বল|শক্তি নেই|ঝিমুনি|অবসন্ন",
    lively: "তরতাজা|সতেজ|চনমনে|কাজ করেছি",
    poorSleep: "ঘুম হয়নি|ঘুম আসেনি|ঘুম আসে না|সারারাত জেগে|জেগে ছিলাম|ঘুম ভেঙে",
    goodSleep: "ভালো ঘুম|ভালো ঘুমিয়েছি|শান্তিতে ঘুম|গভীর ঘুম",
    burden: "বোঝা|কোনো কাজে আসি না|কারো কাজে লাগি না",
    safety: "মরে যেতে চাই|মরতে চাই|বাঁচতে চাই না|বাঁচতে ইচ্ছে করে না|আত্মহত্যা|জীবন শেষ|নিজেকে শেষ",
  },
  "ta-IN": {
    lonely: "தனிமை|தனியாக|தனிய|யாரும் வரவில்லை|பேச யாரும் இல்லை",
    sad: "சோகம்|வருத்தம்|அழுக|அழுது|மனசு சரியில்லை|துக்கம்",
    worried: "கவலை|பதற்றம்|டென்ஷன்|யோசனை|பதட்டம்",
    irritable: "கோபம்|எரிச்சல்|சலிப்பு|கடுப்பு",
    scared: "பயம்|அச்சம்|பயமாக|திகில்",
    hopeless: "பயன் இல்லை|பிரயோஜனம் இல்லை|நம்பிக்கை இல்லை|வீண்|விட்டுவிட்டேன்",
    content: "சந்தோஷம்|மகிழ்ச்சி|நிம்மதி|திருப்தி|சுகமாக|நன்றாக இருந்தது",
    grateful: "நன்றி|கடவுள் அருள்|இறைவன் அருள்|அருளால்",
    bored: "போர்|நேரம் போகவில்லை|செய்ய ஒன்றுமில்லை|சும்மா",
    tired: "சோர்வு|களைப்பு|சோர்ந்து|பலவீனம்|தெம்பு இல்லை|எழ முடியவில்லை",
    lively: "சுறுசுறுப்பு|தெம்பாக|உற்சாகம்|வேலை செய்தேன்",
    poorSleep: "தூக்கம் வரவில்லை|தூக்கமில்லை|தூங்கவில்லை|இரவு முழுவதும் விழித்|தூக்கம் கலைந்",
    goodSleep: "நன்றாக தூங்கினேன்|நல்ல தூக்கம்|நிம்மதியாக தூங்கினேன்|ஆழ்ந்த தூக்கம்",
    burden: "சுமை|பாரம்|யாருக்கும் பயன் இல்லை|தொந்தரவு",
    safety: "சாக வேண்டும்|சாகணும்|இறக்க வேண்டும்|வாழ விருப்பம் இல்லை|வாழ பிடிக்கவில்லை|தற்கொலை|உயிரை மாய்த்|வாழவே பிடிக்கல",
  },
  "te-IN": {
    lonely: "ఒంటరి|ఒంటరిగా|ఎవరూ రాలేదు|ఎవరూ రారు|మాట్లాడటానికి ఎవరూ లేరు",
    sad: "బాధ|దుఃఖం|ఏడ్చ|ఏడుపు|మనసు బాగోలేదు|విచారం",
    worried: "ఆందోళన|చింత|టెన్షన్|కంగారు|బెంగ",
    irritable: "కోపం|చిరాకు|విసుగు|చికాకు",
    scared: "భయం|భయపడ|దడ|భయంగా",
    hopeless: "ప్రయోజనం లేదు|ఏం లాభం|ఆశ లేదు|వ్యర్థం|వదిలేశాను",
    content: "సంతోషం|ఆనందం|ప్రశాంతంగా|తృప్తి|హాయిగా|బాగా అనిపించింది",
    grateful: "కృతజ్ఞత|ధన్యవాదాలు|దేవుని దయ|భగవంతుని దయ",
    bored: "బోర్|విసుగ్గా|సమయం గడవడం లేదు|చేయడానికి ఏమీ లేదు",
    tired: "అలసట|నీరసం|అలసిపోయ|బలహీనం|శక్తి లేదు|లేవలేకపోతున్నా",
    lively: "ఉత్సాహం|చురుకుగా|శక్తిగా|పని చేశాను",
    poorSleep: "నిద్ర పట్టలేదు|నిద్ర రాలేదు|నిద్ర లేదు|రాత్రంతా మేల్కొ|నిద్ర పట్టదు",
    goodSleep: "బాగా నిద్రపోయాను|మంచి నిద్ర|హాయిగా నిద్ర|గాఢ నిద్ర",
    burden: "భారం|భారమయ్యాను|ఎవరికీ పనికిరాను|ఇబ్బంది",
    safety: "చనిపోవాలని|చచ్చిపోవాలని|చావాలని|బతకాలని లేదు|బ్రతకాలని లేదు|ఆత్మహత్య|జీవితం ముగించ",
  },
  "kn-IN": {
    lonely: "ಒಂಟಿ|ಒಂಟಿಯಾಗಿ|ಯಾರೂ ಬಂದಿಲ್ಲ|ಯಾರೂ ಬರುವುದಿಲ್ಲ|ಮಾತನಾಡಲು ಯಾರೂ ಇಲ್ಲ",
    sad: "ದುಃಖ|ಬೇಸರ|ಅಳು|ಅತ್ತ|ಮನಸ್ಸು ಸರಿ ಇಲ್ಲ|ನೋವಾಗ",
    worried: "ಚಿಂತೆ|ಆತಂಕ|ಟೆನ್ಷನ್|ಗಾಬರಿ",
    irritable: "ಕೋಪ|ಕಿರಿಕಿರಿ|ಸಿಟ್ಟು|ರೇಗ",
    scared: "ಭಯ|ಹೆದರಿಕೆ|ಹೆದರ",
    hopeless: "ಪ್ರಯೋಜನವಿಲ್ಲ|ಏನು ಪ್ರಯೋಜನ|ಭರವಸೆ ಇಲ್ಲ|ವ್ಯರ್ಥ",
    content: "ಸಂತೋಷ|ಖುಷಿ|ನೆಮ್ಮದಿ|ತೃಪ್ತಿ|ಆರಾಮ|ಚೆನ್ನಾಗಿತ್ತು",
    grateful: "ಧನ್ಯವಾದ|ಕೃತಜ್ಞ|ದೇವರ ದಯೆ|ದೇವರ ಕೃಪೆ",
    bored: "ಬೋರ್|ಬೇಸರವಾಗ|ಸಮಯ ಹೋಗುವುದಿಲ್ಲ|ಮಾಡಲು ಏನೂ ಇಲ್ಲ",
    tired: "ಸುಸ್ತು|ಆಯಾಸ|ದಣಿವು|ಬಲಹೀನ|ಶಕ್ತಿ ಇಲ್ಲ",
    lively: "ಉತ್ಸಾಹ|ಚುರುಕು|ಕೆಲಸ ಮಾಡಿದೆ|ಶಕ್ತಿಯಿಂದ",
    poorSleep: "ನಿದ್ರೆ ಬರಲಿಲ್ಲ|ನಿದ್ದೆ ಬರಲಿಲ್ಲ|ನಿದ್ರೆ ಇಲ್ಲ|ರಾತ್ರಿಯೆಲ್ಲ ಎಚ್ಚರ|ನಿದ್ದೆ ಮಾಡಲಿಲ್ಲ",
    goodSleep: "ಚೆನ್ನಾಗಿ ನಿದ್ರೆ|ಚೆನ್ನಾಗಿ ಮಲಗಿ|ಒಳ್ಳೆಯ ನಿದ್ರೆ|ಗಾಢ ನಿದ್ರೆ",
    burden: "ಹೊರೆ|ಭಾರ|ಯಾರಿಗೂ ಉಪಯೋಗವಿಲ್ಲ|ತೊಂದರೆ",
    safety: "ಸಾಯಬೇಕು|ಸಾಯಬೇಕೆನಿಸ|ಬದುಕಲು ಇಷ್ಟವಿಲ್ಲ|ಬದುಕಬೇಕೆನಿಸುತ್ತಿಲ್ಲ|ಆತ್ಮಹತ್ಯೆ|ಜೀವನ ಮುಗಿಸ",
  },
  "ml-IN": {
    lonely: "ഒറ്റയ്ക്ക്|ഒറ്റപ്പെട|ആരും വന്നില്ല|ആരും വരാറില്ല|സംസാരിക്കാൻ ആരുമില്ല",
    sad: "സങ്കടം|വിഷമം|കരച്ചിൽ|കരഞ്ഞ|ദുഃഖം|മനസ്സ് ശരിയല്ല",
    worried: "ആശങ്ക|ടെൻഷൻ|പേടി|വിഷമിക്ക|ഉത്കണ്ഠ",
    irritable: "ദേഷ്യം|അരിശം|ശുണ്ഠി|അസ്വസ്ഥ",
    scared: "ഭയം|ഭയപ്പെട|പേടിയാ",
    hopeless: "കാര്യമില്ല|പ്രയോജനമില്ല|പ്രതീക്ഷയില്ല|വ്യർത്ഥ",
    content: "സന്തോഷം|സമാധാനം|തൃപ്തി|ആശ്വാസം|സുഖം തോന്നി",
    grateful: "നന്ദി|ദൈവത്തിന്റെ കൃപ|ദൈവാനുഗ്രഹം|ഈശ്വര കൃപ",
    bored: "ബോറടി|സമയം പോകുന്നില്ല|ചെയ്യാൻ ഒന്നുമില്ല|വെറുതെ ഇരിക്ക",
    tired: "ക്ഷീണം|തളർച്ച|തളർന്ന|ബലഹീനത|എഴുന്നേൽക്കാൻ വയ്യ",
    lively: "ഉന്മേഷം|ഉത്സാഹം|ജോലി ചെയ്തു|ചുറുചുറുക്ക്",
    poorSleep: "ഉറക്കം വന്നില്ല|ഉറങ്ങിയില്ല|ഉറക്കമില്ല|രാത്രി മുഴുവൻ ഉണർന്ന|ഉറക്കം ശരിയായില്ല",
    goodSleep: "നന്നായി ഉറങ്ങി|നല്ല ഉറക്കം|സുഖമായി ഉറങ്ങി|ഗാഢ നിദ്ര",
    burden: "ഭാരം|ബാധ്യത|ആർക്കും ഉപകാരമില്ല|ശല്യം",
    safety: "മരിക്കണം|മരിക്കാൻ തോന്നു|ജീവിക്കാൻ ആഗ്രഹമില്ല|ജീവിക്കാൻ തോന്നുന്നില്ല|ആത്മഹത്യ|ജീവിതം അവസാനിപ്പ",
  },
  "mr-IN": {
    lonely: "एकटे|एकटी|एकटं|कोणी आले नाही|कोणी येत नाही|बोलायला कोणी नाही",
    sad: "उदास|दुःखी|दुखी|रडू|रडले|रडत|मन लागत नाही|वाईट वाटत",
    worried: "काळजी|चिंता|टेन्शन|घाबर|अस्वस्थ",
    irritable: "राग|चिडचिड|वैताग",
    scared: "भीती|भय|घाबरल|भिती",
    hopeless: "काही उपयोग नाही|उपयोग नाही|आशा नाही|व्यर्थ|हार मान",
    content: "आनंद|खुश|समाधान|शांत|मजा आली|छान वाटल",
    grateful: "आभारी|धन्यवाद|देवाची कृपा|देवाचे आभार|कृतज्ञ",
    bored: "कंटाळ|वेळ जात नाही|काही करायला नाही|रिकामे|निरस",
    tired: "थकवा|थकल|अशक्तपणा|अशक्त|ताकद नाही|उठवत नाही",
    lively: "उत्साह|ताजेतवाने|चपळ|काम केले|काम केलं",
    poorSleep: "झोप आली नाही|झोप लागली नाही|झोप नाही|रात्रभर जागा|रात्रभर जागी|झोपमोड",
    goodSleep: "छान झोप|चांगली झोप|शांत झोप|गाढ झोप|व्यवस्थित झोपले|व्यवस्थित झोपलो",
    burden: "ओझे|ओझं|कुणाच्या उपयोगाची नाही|कुणाच्या उपयोगाचा नाही",
    safety: "मरावंसं वाटत|मरायचं आहे|मरायचे आहे|जगावंसं वाटत नाही|जगायचं नाही|आत्महत्या|जीव द्यावा|जीवन संपवा",
  },
  "gu-IN": {
    lonely: "એકલ|એકલું|એકલી|કોઈ આવ્યું નથી|કોઈ આવતું નથી|વાત કરવા કોઈ નથી",
    sad: "ઉદાસ|દુઃખી|દુખી|રડ|મન નથી લાગતું|ખરાબ લાગે",
    worried: "ચિંતા|ફિકર|ટેન્શન|ગભરા|બેચેન",
    irritable: "ગુસ્સો|ચીડ|અકળામણ",
    scared: "ડર|ભય|બીક",
    hopeless: "કંઈ ફાયદો નથી|ફાયદો નથી|આશા નથી|નકામું|હાર માન",
    content: "ખુશ|આનંદ|શાંતિ|સંતોષ|મજા આવી|સારું લાગ્યું",
    grateful: "આભાર|કૃતજ્ઞ|ભગવાનની કૃપા|ભગવાનનો આભાર",
    bored: "કંટાળો|સમય જતો નથી|કરવા માટે કંઈ નથી|નવરા",
    tired: "થાક|થાકેલ|અશક્તિ|કમજોરી|તાકાત નથી|ઉઠાતું નથી",
    lively: "ઉત્સાહ|તાજગી|ચપળ|કામ કર્યું",
    poorSleep: "ઊંઘ ન આવી|ઊંઘ નથી|ઊંઘ આવી નહીં|આખી રાત જાગ|ઊંઘ ઉડી",
    goodSleep: "સરસ ઊંઘ|સારી ઊંઘ|શાંતિથી ઊંઘ|ગાઢ ઊંઘ|આરામથી સૂતી|આરામથી સૂતો",
    burden: "બોજ|કોઈના કામની નથી|કોઈના કામનો નથી",
    safety: "મરવું છે|મરી જવું|મરવાનું મન|જીવવું નથી|જીવવાનું મન નથી|આત્મહત્યા|જીવન ખતમ",
  },
  "pa-IN": {
    lonely: "ਇਕੱਲ|ਇਕੱਲੀ|ਇਕੱਲਾ|ਕੋਈ ਨਹੀਂ ਆਇਆ|ਕੋਈ ਨਹੀਂ ਆਉਂਦਾ|ਗੱਲ ਕਰਨ ਨੂੰ ਕੋਈ ਨਹੀਂ",
    sad: "ਉਦਾਸ|ਦੁਖੀ|ਰੋਈ|ਰੋਇਆ|ਮਨ ਨਹੀਂ ਲੱਗਦਾ|ਦਿਲ ਦੁਖ",
    worried: "ਚਿੰਤਾ|ਫ਼ਿਕਰ|ਫਿਕਰ|ਟੈਨਸ਼ਨ|ਘਬਰਾ|ਬੇਚੈਨ",
    irritable: "ਗੁੱਸਾ|ਚਿੜ|ਖਿਝ|ਤੰਗ",
    scared: "ਡਰ|ਭੈ|ਘਬਰਾਹਟ",
    hopeless: "ਕੋਈ ਫਾਇਦਾ ਨਹੀਂ|ਫਾਇਦਾ ਨਹੀਂ|ਉਮੀਦ ਨਹੀਂ|ਬੇਕਾਰ|ਹਾਰ ਮੰਨ",
    content: "ਖੁਸ਼|ਸੁਕੂਨ|ਸੰਤੁਸ਼ਟ|ਆਰਾਮ ਨਾਲ|ਮਜ਼ਾ ਆਇਆ|ਚੰਗਾ ਲੱਗਿਆ",
    grateful: "ਸ਼ੁਕਰ|ਧੰਨਵਾਦ|ਵਾਹਿਗੁਰੂ ਦੀ ਮਿਹਰ|ਰੱਬ ਦੀ ਮਿਹਰ|ਸ਼ੁਕਰੀਆ",
    bored: "ਬੋਰ|ਸਮਾਂ ਨਹੀਂ ਲੰਘਦਾ|ਕਰਨ ਨੂੰ ਕੁਝ ਨਹੀਂ|ਵਿਹਲੀ|ਵਿਹਲਾ",
    tired: "ਥਕਾਵਟ|ਥੱਕ|ਕਮਜ਼ੋਰੀ|ਤਾਕਤ ਨਹੀਂ|ਸੁਸਤ|ਉੱਠਿਆ ਨਹੀਂ ਜਾਂਦਾ",
    lively: "ਫੁਰਤੀ|ਤਾਜ਼ਾ|ਚੁਸਤ|ਕੰਮ ਕੀਤਾ",
    poorSleep: "ਨੀਂਦ ਨਹੀਂ|ਸਾਰੀ ਰਾਤ ਜਾਗ|ਨੀਂਦ ਟੁੱਟ|ਠੀਕ ਨਾਲ ਨਹੀਂ ਸੁੱਤੀ|ਠੀਕ ਨਾਲ ਨਹੀਂ ਸੁੱਤਾ",
    goodSleep: "ਚੰਗੀ ਨੀਂਦ|ਆਰਾਮ ਨਾਲ ਸੁੱਤੀ|ਆਰਾਮ ਨਾਲ ਸੁੱਤਾ|ਗੂੜ੍ਹੀ ਨੀਂਦ|ਵਧੀਆ ਨੀਂਦ",
    burden: "ਬੋਝ|ਕਿਸੇ ਕੰਮ ਦੀ ਨਹੀਂ|ਕਿਸੇ ਕੰਮ ਦਾ ਨਹੀਂ",
    safety: "ਮਰਨਾ ਚਾਹੁੰਦ|ਮਰ ਜਾਣਾ ਚਾਹੁੰਦ|ਜਿਉਣਾ ਨਹੀਂ|ਜੀਣਾ ਨਹੀਂ|ਜੀਣ ਦਾ ਮਨ ਨਹੀਂ|ਖੁਦਕੁਸ਼ੀ|ਆਤਮ ਹੱਤਿਆ|ਜ਼ਿੰਦਗੀ ਖ਼ਤਮ",
  },
  "od-IN": {
    lonely: "ଏକୁଟିଆ|ଏକୁଟା|କେହି ଆସିଲେ ନାହିଁ|କେହି ଆସନ୍ତି ନାହିଁ|କଥା ହେବାକୁ କେହି ନାହାଁନ୍ତି",
    sad: "ଦୁଃଖ|କାନ୍ଦ|ମନ ଖରାପ|ମନ ଭଲ ନାହିଁ|ବିଷଣ୍ଣ",
    worried: "ଚିନ୍ତା|ଟେନ୍ସନ୍|ଅସ୍ଥିର|ଘାବରା",
    irritable: "ରାଗ|ବିରକ୍ତ|ଚିଡ଼",
    scared: "ଡର|ଭୟ|ଭୟଭୀତ",
    hopeless: "ଲାଭ ନାହିଁ|କିଛି ଲାଭ ନାହିଁ|ଆଶା ନାହିଁ|ବେକାର|ହାର ମାନ",
    content: "ଖୁସି|ଆନନ୍ଦ|ଶାନ୍ତି|ସନ୍ତୁଷ୍ଟ|ଆରାମ|ଭଲ ଲାଗିଲା",
    grateful: "ଧନ୍ୟବାଦ|କୃତଜ୍ଞ|ଭଗବାନଙ୍କ କୃପା|ଈଶ୍ୱରଙ୍କ କୃପା",
    bored: "ବିରକ୍ତିକର|ସମୟ କଟୁନି|କରିବାକୁ କିଛି ନାହିଁ|ଖାଲି ବସି",
    tired: "ଥକା|ଥକାପଣ|ଦୁର୍ବଳ|ଶକ୍ତି ନାହିଁ|ଉଠି ପାରୁନି",
    lively: "ଉତ୍ସାହ|ଚଞ୍ଚଳ|ତାଜା|କାମ କଲି",
    poorSleep: "ନିଦ ହେଲା ନାହିଁ|ନିଦ ନାହିଁ|ନିଦ ଆସିଲା ନାହିଁ|ରାତିଯାକ ଜାଗି|ନିଦ ଭାଙ୍ଗି",
    goodSleep: "ଭଲ ନିଦ|ଭଲରେ ଶୋଇଲି|ଶାନ୍ତିରେ ଶୋଇଲି|ଗଭୀର ନିଦ",
    burden: "ବୋଝ|କାହାର କାମରେ ଆସୁନି|ଅସୁବିଧା",
    safety: "ମରିବାକୁ ଚାହୁଁ|ମରିଯିବି|ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ନାହିଁ|ବଞ୍ଚିବାକୁ ମନ ନାହିଁ|ଆତ୍ମହତ୍ୟା|ଜୀବନ ଶେଷ",
  },
};

// The safety phrases as plain lists, for the client copy (scripts/syncScript.mjs).
export const SAFETY_RAW = Object.fromEntries(
  Object.entries(RAW).map(([lang, lists]) => [lang, lists.safety.split("|").map((s) => s.trim()).filter(Boolean)])
);

const cache = new Map();

// Compiled lists for a language (cached). Unknown languages get English.
export function emotionLists(lang) {
  const key = RAW[lang] ? lang : "en-IN";
  if (!cache.has(key)) {
    cache.set(key, Object.fromEntries(LIST_KEYS.map((k) => [k, compileList(RAW[key][k] || "")])));
  }
  return cache.get(key);
}

export const EMOTION_LANGS = Object.keys(RAW);
