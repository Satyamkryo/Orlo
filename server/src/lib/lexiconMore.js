// Word lists for the nine languages beyond Hindi and English, in native
// script plus common romanised forms (like Hindi's "gir gayi", "chakkar").
// Not reviewed by native speakers. lexicon.js merges these into the shared
// lists; web/src/checkin/wordsMore.js is generated from this file by
// scripts/syncScript.mjs so the client and server lists stay identical.
//
// Matching rules (see extract.js and web/src/checkin/understand.js):
//  - YES / NO / Latin URGENT entries match whole words or phrases only, so
//    inflected forms are listed one by one.
//  - Non-Latin URGENT entries match as substrings: a false alarm is safer
//    than a missed fall. Keep them specific (a stem like "ಬಿದ್ದೆ", never a
//    common word), and add everyday collisions to NOT_URGENT.
//  - MEDICAL, PAIN, BODY_PARTS, ATE_POORLY, STAYED_IN, LOW_MOOD match as
//    substrings. WENT_OUT and NEGATIONS match whole tokens.

export const MORE = {
  "bn-IN": {
    YES: ["হ্যাঁ", "হ্যা", "হাঁ", "খেয়েছি", "খেয়ে নিয়েছি", "নিয়েছি", "ঠিক আছে", "জি", "hyan", "hya", "kheyechi", "kheye nichi", "niyechi", "thik ache"],
    NO: ["না", "নাহ", "খাইনি", "খাওয়া হয়নি", "নিইনি", "নেই", "ভুলে গেছি", "ভুলে গিয়েছি", "এখনও না", "nai", "khaini", "khai ni", "bhule gechi", "ekhono na"],
    URGENT: ["পড়ে গেছি", "পড়ে গেলাম", "পড়ে গিয়েছি", "পড়ে গিয়েছিলাম", "পড়ে গিয়ে", "বুকে ব্যথা", "বুকে ব্যাথা", "শ্বাস কষ্ট", "শ্বাস নিতে পারছি না", "মাথা ঘুরছে", "মাথা ঘুরে", "অজ্ঞান", "রক্ত পড়ছে", "রক্ত বেরোচ্ছে", "রক্তক্ষরণ", "হাসপাতাল", "অ্যাম্বুলেন্স", "pore gechi", "pore gelam", "pore giyechi", "buke byatha", "shash kosto", "matha ghurche", "ojnan", "rokto porche"],
    NOT_URGENT: ["রক্তচাপ", "রক্তে শর্করা"],
    MEDICAL: ["দুটো ট্যাবলেট", "দুটো ওষুধ", "বেশি ওষুধ", "বেশি ট্যাবলেট", "ডবল ডোজ", "ওষুধ বন্ধ", "ওষুধ বদল", "duto tablet", "beshi oshudh", "oshudh bondho", "oshudh bodol"],
    SCAM: ["ওটিপি", "ওয়ান টাইম পাসওয়ার্ড", "ব্যাংক অ্যাকাউন্ট", "অ্যাকাউন্ট নম্বর", "ব্যাংক তথ্য", "কেওয়াইসি", "কার্ড নম্বর", "লটারি", "পুরস্কার", "টাকা পাঠান", "টাকা ট্রান্সফার", "অ্যাকাউন্ট বন্ধ", "otp dao", "otp din", "bank account", "taka pathan", "lottery peyeche"],
    PAIN: ["ব্যথা", "ব্যাথা", "যন্ত্রণা", "byatha"],
    BODY_PARTS: ["হাঁটু", "কোমর", "পিঠ", "মাথা", "পায়ে", "বুক", "পেট", "হাত", "কাঁধ", "জয়েন্ট", "চোখ", "hatu", "komor", "pith", "matha", "buk", "haat", "kandh", "chokh"],
    ATE_POORLY: ["খিদে নেই", "খাইনি", "কম খেয়েছি", "শুধু চা", "khide nei"],
    WENT_OUT: ["গিয়েছিলাম", "গিয়েছি", "গেছিলাম", "মন্দিরে", "বাজারে", "প্রতিবেশী", "দেখা", "হাঁটতে", "বন্ধু", "gechilam", "giyechilam", "mandire", "bajare", "pratibeshi", "bondhu"],
    STAYED_IN: ["বাড়িতেই ছিলাম", "কোথাও যাইনি", "যাইনি", "কেউ আসেনি", "একা", "bari te chilam", "jaini", "keu aseni"],
    LOW_MOOD: ["মন খারাপ", "ক্লান্ত", "দুশ্চিন্তা", "কান্না", "মন ভালো নেই"],
    NEGATIONS: ["না", "নেই", "নয়", "nai"],
  },
  "ta-IN": {
    YES: ["ஆம்", "ஆமாம்", "ஆமா", "சரி", "எடுத்தேன்", "எடுத்துக்கொண்டேன்", "சாப்பிட்டேன்", "போட்டேன்", "போட்டுக்கிட்டேன்", "aam", "amam", "aama", "sari", "eduthen", "eduthuten", "saptaen", "saptan", "saapten", "pottaen", "potten"],
    NO: ["இல்லை", "இல்ல", "இல்லீங்க", "எடுக்கவில்லை", "சாப்பிடவில்லை", "போடவில்லை", "மறந்துவிட்டேன்", "மறந்துட்டேன்", "வேண்டாம்", "illai", "illa", "illaiye", "edukkala", "edukkavillai", "saappidala", "marandhuten", "marandhuvitten"],
    URGENT: ["விழுந்", "கீழே விழ", "நெஞ்சு வலி", "நெஞ்சில் வலி", "மார்பு வலி", "மூச்சு திணறல்", "மூச்சு விட முடியவில்லை", "மூச்சு வரவில்லை", "தலைசுற்றல்", "தலை சுற்று", "மயக்கம்", "மயங்கி", "இரத்தம்", "ரத்தம்", "மருத்துவமனை", "ஆம்புலன்ஸ்", "vizhunden", "vilundhuten", "vizhundhuten", "nenju vali", "moochu thinaral", "thalai suthal", "mayakkam", "irathham"],
    NOT_URGENT: ["இரத்த அழுத்தம்", "ரத்த அழுத்தம்", "இரத்த சர்க்கரை", "ரத்த சர்க்கரை"],
    MEDICAL: ["இரண்டு மாத்திரை", "கூடுதல் மாத்திரை", "மாத்திரையை நிறுத்த", "மருந்தை நிறுத்த", "மருந்து மாற்ற", "இரட்டை டோஸ்", "எடுத்துக்கொள்ளலாமா", "irandu mathirai", "mathirai nirutha", "marundhu maatra"],
    SCAM: ["ஓடிபி", "வங்கி கணக்கு", "கணக்கு எண்", "வங்கி விவரம்", "கேஒய்சி", "அட்டை எண்", "லாட்டரி", "பரிசு", "பணம் அனுப்பு", "கணக்கு முடக்கம்", "otp sollunga", "otp kodu", "bank kanakku", "panam anuppu", "lottery vizhundhadhu"],
    PAIN: ["வலி", "நோவு", "vali"],
    BODY_PARTS: ["முழங்கால்", "முதுகு", "தலை", "கால்", "நெஞ்சு", "வயிறு", "கை", "தோள்", "மூட்டு", "கண்", "muzhangal", "muthugu", "thalai", "vayiru"],
    ATE_POORLY: ["பசி இல்லை", "சாப்பிடவில்லை", "கொஞ்சம்", "டீ மட்டும்", "பசிக்கவில்லை", "pasi illai"],
    WENT_OUT: ["போனேன்", "சென்றேன்", "போயிருந்தேன்", "கோயிலுக்கு", "கடைக்கு", "நண்பர்", "சந்தித்தேன்", "அக்கம்பக்கத்தினர்", "ponen", "poyirunthen", "kovilukku", "kadaikku", "nanbar", "sandhithen"],
    STAYED_IN: ["வெளியே போகவில்லை", "வீட்டிலேயே", "யாரும் வரவில்லை", "தனியாக", "veetlaye", "yaarum varala"],
    LOW_MOOD: ["சோகம்", "தனிமை", "சோர்வு", "கவலை", "அழுகை", "களைப்பு"],
    NEGATIONS: ["இல்லை", "இல்ல", "illai", "illa"],
  },
  "te-IN": {
    YES: ["అవును", "అవునండి", "ఔను", "తీసుకున్నాను", "వేసుకున్నాను", "వేసుకున్నా", "తిన్నాను", "అయింది", "సరే", "avunu", "avunandi", "tisukunnanu", "vesukunnanu", "vesukunna", "sare", "aindi"],
    NO: ["లేదు", "లేదండి", "కాదు", "తీసుకోలేదు", "వేసుకోలేదు", "మర్చిపోయాను", "ఇంకా లేదు", "ledu", "ledandi", "kaadu", "tisukoledu", "vesukoledu", "marchipoyanu"],
    URGENT: ["పడిపోయ", "కింద పడ్డ", "జారి పడ్డ", "ఛాతీ నొప్పి", "ఛాతిలో నొప్పి", "గుండె నొప్పి", "గుండెల్లో నొప్పి", "ఊపిరి ఆడ", "ఊపిరి తీసుకోలేక", "తల తిరుగు", "తల తిరిగ", "స్పృహ తప్పి", "మూర్ఛ", "రక్తం", "ఆసుపత్రి", "హాస్పిటల్", "అంబులెన్స్", "padipoyanu", "padipoya", "chati noppi", "gunde noppi", "oopiri aadatledu", "thala thirugutondi", "raktham"],
    NOT_URGENT: ["రక్తంలో చక్కెర", "రక్తంలో షుగర్", "రక్తపోటు"],
    MEDICAL: ["రెండు మాత్రలు", "రెండు టాబ్లెట్", "ఎక్కువ మాత్ర", "మందు ఆపేయ", "మందు మార్చ", "డబుల్ డోస్", "వేసుకోవచ్చా", "తీసుకోవచ్చా", "rendu matralu", "mandu apeya", "vesukovacha"],
    SCAM: ["ఓటీపీ", "బ్యాంకు ఖాతా", "ఖాతా నంబర్", "బ్యాంకు వివరాలు", "కేవైసీ", "కార్డు నంబర్", "లాటరీ", "బహుమతి", "డబ్బులు పంపండి", "ఖాతా బ్లాక్", "otp cheppandi", "otp ivvandi", "bank khata", "dabbulu pampandi", "lottery vachindi"],
    PAIN: ["నొప్పి", "noppi"],
    BODY_PARTS: ["మోకాలు", "నడుము", "వెన్ను", "తల", "కాలు", "ఛాతీ", "కడుపు", "చేయి", "భుజం", "కీళ్ళు", "కన్ను", "mokalu", "nadumu", "kadupu", "bhujam"],
    ATE_POORLY: ["ఆకలి లేదు", "తినలేదు", "కొంచెం", "టీ మాత్రమే", "akali ledu", "tinaledu"],
    WENT_OUT: ["వెళ్లాను", "వెళ్ళాను", "గుడికి", "మార్కెట్‌కి", "పొరుగువారు", "స్నేహితుడు", "స్నేహితురాలు", "కలిశాను", "velanu", "gudiki", "market", "snehitudu", "kalisanu"],
    STAYED_IN: ["బయటకు వెళ్లలేదు", "బయటకు వెళ్ళలేదు", "ఇంట్లోనే", "ఎవరూ రాలేదు", "ఒంటరిగా", "intlone", "evvaru raledu"],
    LOW_MOOD: ["బాధగా", "ఒంటరి", "అలసట", "ఆందోళన", "ఏడుపు", "దిగులు"],
    NEGATIONS: ["లేదు", "కాదు", "ledu", "kaadu"],
  },
  "kn-IN": {
    YES: ["ಹೌದು", "ಹೌದ್ರೀ", "ತೆಗೆದುಕೊಂಡೆ", "ತಗೊಂಡೆ", "ತೆಗೆದುಕೊಂಡಿದ್ದೇನೆ", "ತಿಂದೆ", "ಆಯ್ತು", "ಸರಿ", "houdu", "haudu", "tagonde", "tegedukonde", "tinde", "aytu", "sari"],
    NO: ["ಇಲ್ಲ", "ಇಲ್ಲಾ", "ಇಲ್ಲಪ್ಪ", "ತೆಗೆದುಕೊಂಡಿಲ್ಲ", "ತಗೊಂಡಿಲ್ಲ", "ತಿಂದಿಲ್ಲ", "ಮರೆತುಬಿಟ್ಟೆ", "ಮರೆತೆ", "ಇನ್ನೂ ಇಲ್ಲ", "illa", "tagondilla", "tegedukondilla", "tindilla", "marethe", "innu illa"],
    URGENT: ["ಬಿದ್ದೆ", "ಬಿದ್ದಿದ್ದೇನೆ", "ಬಿದ್ದು", "ಕೆಳಗೆ ಬಿದ್ದ", "ಎದೆ ನೋವು", "ಎದೆಯಲ್ಲಿ ನೋವು", "ಉಸಿರಾಟದ ತೊಂದರೆ", "ಉಸಿರು ಕಟ್ಟ", "ಉಸಿರಾಡಲು ಆಗ", "ತಲೆ ಸುತ್ತ", "ತಲೆಸುತ್ತು", "ಮೂರ್ಛೆ", "ಪ್ರಜ್ಞೆ", "ರಕ್ತಸ್ರಾವ", "ರಕ್ತ ಬರ", "ರಕ್ತ ಬಂ", "ಆಸ್ಪತ್ರೆ", "ಆಂಬ್ಯುಲೆನ್ಸ್", "bidde", "biddidini", "yede novu", "usiru katta", "tale sutthu", "moorche", "raktha"],
    NOT_URGENT: ["ರಕ್ತದೊತ್ತಡ", "ರಕ್ತದ ಒತ್ತಡ"],
    MEDICAL: ["ಎರಡು ಮಾತ್ರೆ", "ಹೆಚ್ಚು ಮಾತ್ರೆ", "ಮಾತ್ರೆ ನಿಲ್ಲಿಸ", "ಔಷಧ ನಿಲ್ಲಿಸ", "ಔಷಧ ಬದಲ", "ತೆಗೆದುಕೊಳ್ಳಬಹುದಾ", "ತಗೋಬಹುದಾ", "eradu matre", "matre nillisa"],
    SCAM: ["ಒಟಿಪಿ", "ಬ್ಯಾಂಕ್ ಖಾತೆ", "ಖಾತೆ ಸಂಖ್ಯೆ", "ಬ್ಯಾಂಕ್ ವಿವರ", "ಕೆವೈಸಿ", "ಕಾರ್ಡ್ ಸಂಖ್ಯೆ", "ಲಾಟರಿ", "ಬಹುಮಾನ", "ಹಣ ಕಳುಹಿಸಿ", "ಖಾತೆ ಬ್ಲಾಕ್", "otp heli", "otp kodi", "bank khate", "hana kaluhisi", "lottery bandidhe"],
    PAIN: ["ನೋವು", "novu"],
    BODY_PARTS: ["ಮೊಣಕಾಲು", "ಬೆನ್ನು", "ತಲೆ", "ಕಾಲು", "ಎದೆ", "ಹೊಟ್ಟೆ", "ಕೈ", "ಭುಜ", "ಕೀಲು", "ಕಣ್ಣು", "monakalu", "bennu", "hotte"],
    ATE_POORLY: ["ಹಸಿವಿಲ್ಲ", "ತಿಂದಿಲ್ಲ", "ಸ್ವಲ್ಪ", "ಚಹಾ ಮಾತ್ರ", "hasivilla"],
    WENT_OUT: ["ಹೋಗಿದ್ದೆ", "ಹೋದೆ", "ದೇವಸ್ಥಾನ", "ಮಾರುಕಟ್ಟೆ", "ನೆರೆಹೊರೆಯವರು", "ಸ್ನೇಹಿತ", "ಭೇಟಿಯಾದೆ", "hogidde", "hode", "devasthana", "snehita", "bhetiyade"],
    STAYED_IN: ["ಹೊರಗೆ ಹೋಗಿಲ್ಲ", "ಮನೆಯಲ್ಲೇ", "ಯಾರೂ ಬಂದಿಲ್ಲ", "ಒಬ್ಬಂಟಿ", "maneyalle", "yaru bandilla"],
    LOW_MOOD: ["ದುಃಖ", "ಒಂಟಿ", "ಆಯಾಸ", "ಚಿಂತೆ", "ಅಳು"],
    NEGATIONS: ["ಇಲ್ಲ", "ಇಲ್ಲಾ", "illa"],
  },
  "ml-IN": {
    YES: ["അതെ", "ശരി", "കഴിച്ചു", "കഴിച്ചിട്ടുണ്ട്", "എടുത്തു", "athe", "athey", "sheri", "shari", "kazhichu", "kazhichittund", "eduthu"],
    NO: ["ഇല്ല", "ഇല്ലാ", "കഴിച്ചില്ല", "കഴിച്ചിട്ടില്ല", "എടുത്തില്ല", "മറന്നു", "മറന്നുപോയി", "ഇതുവരെ ഇല്ല", "illa", "illaa", "kazhichilla", "eduthilla", "marannu", "marannupoyi"],
    URGENT: ["വീണു", "വീണുപോയി", "നെഞ്ചുവേദന", "നെഞ്ച് വേദന", "നെഞ്ചിൽ വേദന", "ശ്വാസം മുട്ട", "ശ്വാസംമുട്ട", "ശ്വാസം കിട്ടു", "തലചുറ്റ", "തല ചുറ്റ", "ബോധം പോയ", "ബോധക്ഷയ", "രക്തം", "ആശുപത്രി", "ആംബുലൻസ്", "veenu", "veenupoyi", "nenju vedana", "shwasam muttu", "thala chuttu", "raktham"],
    NOT_URGENT: ["രക്തസമ്മർദ്ദ", "രക്തത്തിലെ പഞ്ചസാര"],
    MEDICAL: ["രണ്ട് ഗുളിക", "രണ്ടു ഗുളിക", "കൂടുതൽ ഗുളിക", "ഗുളിക നിർത്ത", "മരുന്ന് നിർത്ത", "മരുന്ന് മാറ്റ", "കഴിക്കാമോ", "randu gulika", "marunnu nirthan"],
    SCAM: ["ഒടിപി", "ബാങ്ക് അക്കൗണ്ട്", "അക്കൗണ്ട് നമ്പർ", "ബാങ്ക് വിവരം", "കെവൈസി", "കാർഡ് നമ്പർ", "ലോട്ടറി", "സമ്മാനം", "പണം അയയ്ക്കൂ", "അക്കൗണ്ട് ബ്ലോക്ക്", "otp parayu", "otp tharu", "bank account", "panam ayachu", "lottery adichu"],
    PAIN: ["വേദന", "vedana"],
    BODY_PARTS: ["മുട്ട്", "നടു", "പുറം", "തല", "കാൽ", "നെഞ്ച്", "വയറ്", "കൈ", "തോൾ", "സന്ധി", "കണ്ണ്", "mutt", "nadu", "thala", "vayar"],
    ATE_POORLY: ["വിശപ്പില്ല", "കഴിച്ചില്ല", "കുറച്ച്", "ചായ മാത്രം", "vishappilla"],
    WENT_OUT: ["പോയി", "പോയിരുന്നു", "അമ്പലത്തിൽ", "കടയിൽ", "അയൽക്കാർ", "സുഹൃത്ത്", "കണ്ടു", "poyi", "poyirunnu", "ambalathil", "kadayil", "suhruth", "kandu"],
    STAYED_IN: ["പുറത്തു പോയില്ല", "വീട്ടിൽ തന്നെ", "ആരും വന്നില്ല", "ഒറ്റയ്ക്ക്", "veettil thanne", "aarum vannilla"],
    LOW_MOOD: ["സങ്കടം", "ഒറ്റപ്പെട്ട", "ക്ഷീണം", "ആശങ്ക", "കരച്ചിൽ"],
    NEGATIONS: ["ഇല്ല", "ഇല്ലാ", "illa"],
  },
  "mr-IN": {
    YES: ["हो", "होय", "घेतलं", "घेतले", "घेतली", "घेतलं आहे", "खाल्लं", "झालं", "बरोबर", "ho", "hoy", "ghetla", "ghetli", "ghetale", "khalla", "jhala", "barobar"],
    NO: ["नाही", "नाही घेतलं", "नाही घेतले", "घेतलं नाही", "घेतले नाही", "घेतली नाही", "खाल्लं नाही", "विसरले", "विसरलो", "अजून नाही", "नको", "nahi ghetla", "ghetla nahi", "visarle", "visarlo", "ajun nahi"],
    URGENT: ["घसरून पडले", "घसरून पडलो", "खाली पडले", "खाली पडलो", "पाय घसरला", "तोल गेला", "छातीत दुखत", "छातीत वेदना", "छातीत दुखणं", "श्वास घ", "श्वास लागत", "दम लागत", "चक्कर येत", "चक्कर आली", "चक्कर आले", "बेशुद्ध", "रक्तस्राव", "रक्त येत", "रुग्णालय", "हॉस्पिटल", "रुग्णवाहिका", "अ‍ॅम्ब्युलन्स", "ghasrun padle", "ghasrun padlo", "khali padle", "khali padlo", "chhatit dukhat", "shwas", "chakkar yet", "beshuddh"],
    NOT_URGENT: ["रक्तदाब", "रक्तातील साखर"],
    MEDICAL: ["दोन गोळ्या", "जास्त गोळ्या", "गोळी बंद", "औषध बंद", "औषध बदल", "घेऊ का", "घेऊ शकतो", "घेऊ शकते", "don goliya", "aushadh band", "ghevu ka"],
    SCAM: ["ओटीपी", "बँक खाते", "खाते क्रमांक", "बँक तपशील", "केवायसी", "कार्ड नंबर", "लॉटरी", "बक्षीस", "पैसे पाठवा", "खाते बंद", "otp sanga", "otp dya", "bank khate", "paise pathva", "lottery lagli"],
    PAIN: ["दुखत", "दुखणं", "वेदना", "dukhat", "dukhtay"],
    BODY_PARTS: ["गुडघा", "गुडघे", "कंबर", "पाठ", "पाठी", "डोकं", "डोके", "पाय", "छाती", "पोट", "हात", "खांदा", "सांधे", "डोळे", "gudgha", "kambar", "doka"],
    ATE_POORLY: ["भूक नाही", "जेवलो नाही", "जेवले नाही", "थोडं", "फक्त चहा", "bhuk nahi"],
    WENT_OUT: ["गेलो", "गेले", "गेले होते", "मंदिरात", "बाजारात", "शेजारी", "मैत्रीण", "मित्र", "भेटले", "भेटलो", "gelo", "gele", "mandirat", "bajarat", "shejari", "bhetle", "bhetlo"],
    STAYED_IN: ["बाहेर गेलो नाही", "बाहेर गेले नाही", "घरीच", "कोणी आलं नाही", "एकटी", "एकटा", "gharich", "koni ala nahi"],
    LOW_MOOD: ["दुःखी", "एकटं", "थकले", "थकलो", "काळजी", "रडू", "उदास"],
    NEGATIONS: ["नाही", "नको", "nahi"],
  },
  "gu-IN": {
    YES: ["હા", "હાજી", "હા જી", "લીધી", "લીધું", "લઈ લીધી", "લઈ લીધું", "ખાધું", "ખાઈ લીધું", "થઈ ગયું", "સાચું", "ha", "haa", "haji", "lidhi", "lidhu", "lai lidhi", "lai lidhu", "khadhu", "sachu"],
    NO: ["ના", "નહીં", "નથી", "નથી લીધી", "નથી લીધું", "લીધી નથી", "લીધું નથી", "ભૂલી ગઈ", "ભૂલી ગયો", "હજી નહીં", "હજી નથી", "nathi", "lidhi nathi", "lidhu nathi", "bhuli gayo", "bhuli gai", "haji nathi"],
    URGENT: ["પડી ગ", "છાતીમાં દુખ", "છાતીમાં દર્દ", "છાતીમાં દુઃખાવ", "શ્વાસ", "ચક્કર આવ", "બેભાન", "બેહોશ", "લોહી નીકળ", "હોસ્પિટલ", "એમ્બ્યુલન્સ", "padi gayo", "padi gai", "chhatima dukhe", "shwas", "chakkar aave", "bebhan"],
    NOT_URGENT: ["લોહીનું દબાણ", "લોહીનું પ્રેશર"],
    MEDICAL: ["બે ગોળી", "વધારે ગોળી", "ગોળી બંધ", "દવા બંધ", "દવા બદલ", "લઈ શકું", "લઉં કે", "be goli", "dava bandh", "lai shaku"],
    SCAM: ["ઓટીપી", "બેંક ખાતું", "ખાતા નંબર", "બેંક વિગત", "કેવાયસી", "કાર્ડ નંબર", "લોટરી", "ઇનામ", "પૈસા મોકલો", "ખાતું બંધ", "otp kaho", "otp aapo", "bank khatu", "paisa moklo", "lottery lagyu"],
    PAIN: ["દુખાવો", "દુખે", "દર્દ", "dukhavo"],
    BODY_PARTS: ["ઘૂંટણ", "કમર", "પીઠ", "માથું", "માથા", "પગ", "છાતી", "પેટ", "હાથ", "ખભો", "સાંધા", "આંખ", "ghutan", "kamar", "pith", "mathu"],
    ATE_POORLY: ["ભૂખ નથી", "જમ્યા નથી", "થોડું", "ફક્ત ચા", "bhukh nathi"],
    WENT_OUT: ["ગયા", "ગઈ", "ગયો", "મંદિર", "બજાર", "પડોશી", "મિત્ર", "મળ્યા", "મળી", "gaya", "gai", "mandir", "bajar", "padoshi", "mitra", "malya"],
    STAYED_IN: ["બહાર ગયા નથી", "બહાર ગઈ નથી", "ઘરે જ", "કોઈ આવ્યું નથી", "એકલી", "એકલો", "ghare j", "koi avyu nathi"],
    LOW_MOOD: ["ઉદાસ", "એકલું", "થાક", "ચિંતા", "રડવ", "રડી"],
    NEGATIONS: ["ના", "નથી", "નહીં", "nathi"],
  },
  "pa-IN": {
    YES: ["ਹਾਂ", "ਹਾਂ ਜੀ", "ਜੀ", "ਲੈ ਲਈ", "ਲੈ ਲਿਆ", "ਲਈ ਹੈ", "ਖਾ ਲਿਆ", "ਠੀਕ", "ਠੀਕ ਹੈ", "haan ji", "haanji", "le layi", "kha liya", "theek aa", "thik aa"],
    NO: ["ਨਹੀਂ", "ਨਹੀਂ ਜੀ", "ਨਹੀਂ ਲਈ", "ਨਹੀਂ ਲਿਆ", "ਨਾ", "ਅਜੇ ਨਹੀਂ", "ਭੁੱਲ ਗਈ", "ਭੁੱਲ ਗਿਆ", "nahin", "nahin layi", "ajey nahi", "bhul gayi", "bhul gaya"],
    URGENT: ["ਡਿੱਗ", "ਛਾਤੀ ਵਿੱਚ ਦਰਦ", "ਛਾਤੀ 'ਚ ਦਰਦ", "ਸਾਹ ਨਹੀਂ", "ਸਾਹ ਚੜ੍ਹ", "ਸਾਹ ਲੈਣ", "ਸਾਹ ਔਖ", "ਸਾਹ ਫੁੱਲ", "ਚੱਕਰ ਆ", "ਚੱਕਰ ਪਿਆ", "ਬੇਹੋਸ਼", "ਖੂਨ", "ਹਸਪਤਾਲ", "ਐਂਬੂਲੈਂਸ", "digg", "digg pai", "digg gaya", "chhati vich dard", "chakkar aa", "behosh"],
    NOT_URGENT: ["ਖੂਨ ਦਾ ਦਬਾਅ", "ਖੂਨ ਦੀ ਜਾਂਚ", "ਖੂਨ ਵਿੱਚ ਸ਼ੂਗਰ"],
    MEDICAL: ["ਦੋ ਗੋਲੀਆਂ", "ਵੱਧ ਗੋਲੀ", "ਗੋਲੀ ਬੰਦ", "ਦਵਾਈ ਬੰਦ", "ਦਵਾਈ ਬਦਲ", "ਲੈ ਸਕਦੀ", "ਲੈ ਸਕਦਾ", "do goliyan", "dawai band", "le sakda", "le sakdi"],
    SCAM: ["ਓਟੀਪੀ", "ਬੈਂਕ ਖਾਤਾ", "ਖਾਤਾ ਨੰਬਰ", "ਬੈਂਕ ਵੇਰਵਾ", "ਕੇਵਾਈਸੀ", "ਕਾਰਡ ਨੰਬਰ", "ਲਾਟਰੀ", "ਇਨਾਮ", "ਪੈਸੇ ਭੇਜੋ", "ਖਾਤਾ ਬੰਦ", "otp daso", "otp deo", "bank khata", "paise bhejo", "lottery nikli"],
    PAIN: ["ਦਰਦ", "ਪੀੜ", "peed"],
    BODY_PARTS: ["ਗੋਡਾ", "ਗੋਡੇ", "ਕਮਰ", "ਪਿੱਠ", "ਸਿਰ", "ਲੱਤ", "ਪੈਰ", "ਛਾਤੀ", "ਢਿੱਡ", "ਹੱਥ", "ਮੋਢਾ", "ਜੋੜ", "ਅੱਖ", "goda", "godde", "kamar", "pith", "dhidd", "hath"],
    ATE_POORLY: ["ਭੁੱਖ ਨਹੀਂ", "ਨਹੀਂ ਖਾਧਾ", "ਥੋੜ੍ਹਾ", "ਸਿਰਫ਼ ਚਾਹ", "bhukh nahi"],
    WENT_OUT: ["ਗਈ", "ਗਿਆ", "ਗਏ", "ਮੰਦਰ", "ਗੁਰਦੁਆਰੇ", "ਬਾਜ਼ਾਰ", "ਗੁਆਂਢੀ", "ਦੋਸਤ", "ਮਿਲੀ", "ਮਿਲਿਆ", "gayi", "gaya", "mandir", "gurudwara", "bazaar", "guandhi", "dost", "mili", "milya"],
    STAYED_IN: ["ਬਾਹਰ ਨਹੀਂ ਗਈ", "ਬਾਹਰ ਨਹੀਂ ਗਿਆ", "ਘਰ ਹੀ", "ਕੋਈ ਨਹੀਂ ਆਇਆ", "ਇਕੱਲੀ", "ਇਕੱਲਾ", "ghar hi", "koi nahi aaya"],
    LOW_MOOD: ["ਉਦਾਸ", "ਇਕੱਲ", "ਥੱਕ", "ਫ਼ਿਕਰ", "udaas"],
    NEGATIONS: ["ਨਹੀਂ", "ਨਾ", "nahin"],
  },
  "od-IN": {
    YES: ["ହଁ", "ହୁଁ", "ଖାଇଛି", "ଖାଇଲି", "ନେଇଛି", "ନେଇଲି", "ଠିକ୍", "han", "khaichi", "khaili", "neichi", "neili", "thik"],
    NO: ["ନା", "ନାହିଁ", "ଖାଇନି", "ଖାଇ ନାହିଁ", "ନେଇନି", "ଭୁଲିଗଲି", "ଭୁଲି ଯାଇଛି", "ଏବେ ନାହିଁ", "nahin", "khaini", "neini", "bhuligali", "ebe nahin"],
    URGENT: ["ପଡ଼ିଗଲି", "ପଡିଗଲି", "ପଡ଼ି ଯାଇଛି", "ପଡ଼ିଯାଇଛି", "ଛାତିରେ ଯନ୍ତ୍ରଣା", "ଛାତି ଯନ୍ତ୍ରଣା", "ଛାତି ବ୍ୟଥା", "ନିଶ୍ୱାସ", "ଶ୍ୱାସକଷ୍ଟ", "ମୁଣ୍ଡ ବୁଲା", "ଚକ୍କର", "ବେହୋସ", "ଅଚେତ", "ରକ୍ତସ୍ରାବ", "ରକ୍ତ ବାହାର", "ହସ୍ପିଟାଲ", "ଆମ୍ବୁଲାନ୍ସ", "padi gali", "padigali", "chhati jantrana", "munda bula", "behosh"],
    NOT_URGENT: ["ରକ୍ତଚାପ", "ରକ୍ତରେ ଚିନି"],
    MEDICAL: ["ଦୁଇଟି ବଟିକା", "ଦୁଇଟା ବଟିକା", "ଅଧିକ ବଟିକା", "ବଟିକା ବନ୍ଦ", "ଔଷଧ ବନ୍ଦ", "ଔଷଧ ବଦଳ", "ଖାଇପାରିବି", "ଖାଇ ପାରିବି", "dui batika", "osadha banda"],
    SCAM: ["ଓଟିପି", "ବ୍ୟାଙ୍କ ଖାତା", "ଖାତା ନମ୍ବର", "ବ୍ୟାଙ୍କ ବିବରଣୀ", "କେୱାଇସି", "କାର୍ଡ ନମ୍ବର", "ଲଟେରୀ", "ପୁରସ୍କାର", "ଟଙ୍କା ପଠାନ୍ତୁ", "ଖାତା ବନ୍ଦ", "otp kuha", "otp dia", "bank khata", "tanka pathantu", "lottery lagila"],
    PAIN: ["ଯନ୍ତ୍ରଣା", "ବ୍ୟଥା", "ପୀଡ଼ା", "jantrana", "byatha"],
    BODY_PARTS: ["ଆଣ୍ଠୁ", "ଅଣ୍ଟା", "ପିଠି", "ମୁଣ୍ଡ", "ଗୋଡ", "ଛାତି", "ପେଟ", "ହାତ", "କାନ୍ଧ", "ଗଣ୍ଠି", "ଆଖି", "anthu", "anta", "munda", "peta"],
    ATE_POORLY: ["ଭୋକ ନାହିଁ", "ଖାଇ ନାହିଁ", "ଟିକେ", "କେବଳ ଚା", "bhoka nahin"],
    WENT_OUT: ["ଯାଇଥିଲି", "ଗଲି", "ମନ୍ଦିରକୁ", "ବଜାରକୁ", "ପଡ଼ିଶା", "ବନ୍ଧୁ", "ଭେଟିଲି", "jaithili", "gali", "mandiraku", "bajaraku", "bandhu", "bhetili"],
    STAYED_IN: ["ବାହାରକୁ ଯାଇ ନାହିଁ", "ଘରେ ହିଁ", "କେହି ଆସି ନାହାନ୍ତି", "ଏକୁଟିଆ", "ghare hin", "kehi asi nahanti"],
    LOW_MOOD: ["ଦୁଃଖ", "ଏକୁଟିଆ", "ଚିନ୍ତା", "କାନ୍ଦ"],
    NEGATIONS: ["ନା", "ନାହିଁ", "nahin"],
  },
};

const LIST_KEYS = [
  "YES", "NO", "URGENT", "NOT_URGENT", "MEDICAL", "SCAM", "PAIN", "BODY_PARTS",
  "ATE_POORLY", "WENT_OUT", "STAYED_IN", "LOW_MOOD", "NEGATIONS",
];

function merged(key) {
  return Object.values(MORE).flatMap((lists) => lists[key] || []);
}

// One flat list per name, ready to append to the Hindi/English lists.
export const MORE_LISTS = Object.fromEntries(LIST_KEYS.map((key) => [key, merged(key)]));
