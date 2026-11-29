// Style word lists for the speaking-style features (spec 1.15 B), per language.
// English and Hindi (Devanagari + romanised) are checked by the project;
// the other nine languages are a first draft and NOT reviewed by native
// speakers (see README, Known limits).
//
// Matching (see speechFeatures.js): entries are whole words or short phrases.
// Latin entries match whole words. Other scripts match the start of a word, so a
// stem like "थक" also catches "थकी" and "थकान". A leading "=" means "exact word only".
// English is always checked too, because answers mix in English words.

export const STYLE_KEYS = ["self", "neg", "pos", "abs", "min", "social", "future", "hedge", "engage"];

const RAW = {
  "en-IN": {
    self: "i|me|my|myself|mine|i'm|i've|i'll|i'd|im",
    neg: "bad|pain|hurt|hurting|ache|tired|sad|lonely|alone|worried|worry|afraid|scared|sick|weak|useless|hopeless|cry|crying|upset|angry|dizzy|trouble|problem|difficult|awful|terrible|horrible|not good|nobody came",
    pos: "good|better|happy|nice|enjoyed|enjoy|lovely|great|glad|wonderful|peaceful|blessed|thankful|comfortable|rested|energetic|delicious|relaxed|lively",
    abs: "always|never|nothing|nobody|no one|everything|everyone|completely|totally|all the time|entirely|forever|not at all|none",
    min: "i'm fine|i am fine|im fine|it's nothing|its nothing|it is nothing|it's okay|no problem|don't worry|do not worry|nothing to worry|all fine|all okay|never mind|no need|just a little",
    social: "neighbour|neighbours|neighbor|neighbors|friend|friends|son|daughter|grandson|granddaughter|grandchildren|grandson's|visitor|visitors|visited|relative|relatives|family|brother|sister|wife|husband|niece|nephew|daughter-in-law|son-in-law|called me|phoned|met",
    future: "tomorrow|will go|going to|planning|plan|next week|later|soon|i will|we will|want to|looking forward|tonight|this evening|next month|day after",
    hedge: "i don't know|don't know|dont know|maybe|perhaps|not sure|i don't remember|don't remember|can't remember|cannot remember|i forgot|might be|i think",
    engage: "haha|hahaha|hehe|lol|thank you|thanks|god bless|bless you|and you|how are you|what about you|joke|laughed|laughing",
  },
  "hi-IN": {
    self: "मैं|मैंने|मुझे|मुझको|मेरा|मेरी|मेरे|खुद|main|maine|mujhe|mujhko|mera|meri|mere",
    neg: "दर्द|तकलीफ|थक|उदास|अकेल|चिंता|चिन्ता|परेशान|डर|कमज़ोर|कमजोर|बीमार|रोना|रोती|गुस्सा|बेकार|घबरा|बुरा|dard|taklif|thak|udaas|udas|akel|chinta|pareshan|darr|kamzor|bimar|rona|gussa|bekaar|ghabra|bura",
    pos: "अच्छा|अच्छी|अच्छे|खुश|ख़ुश|मज़ा|मजा|बढ़िया|आराम|सुकून|शुक्र|स्वादिष्ट|मज़ेदार|achha|accha|acchi|khush|maza|badhiya|aaram|sukoon|shukr|tasty",
    abs: "हमेशा|कभी नहीं|कुछ नहीं|कोई नहीं|सब कुछ|बिल्कुल|हर समय|हर वक्त|hamesha|kabhi nahi|kuch nahi|koi nahi|sab kuch|bilkul",
    min: "ठीक हूँ|ठीक हूं|ठीक हु|ठीक है|कुछ नहीं|चिंता मत|फिक्र मत|कोई बात नहीं|सब ठीक|theek hoon|theek hun|thik hu|theek hai|kuch nahi|chinta mat|fikar mat|koi baat nahi|sab theek",
    social: "पड़ोसी|पड़ोसन|दोस्त|सहेली|बेटा|बेटी|पोता|पोती|नाती|नातिन|रिश्तेदार|बहू|दामाद|भाई|बहन|पति|पत्नी|मिलने आ|padosi|dost|saheli|beta|beti|pota|poti|nati|rishtedar|bahu|damad|bhai|behen|bahan",
    future: "=कल|परसों|जाऊँगी|जाऊंगी|जाऊँगा|जाऊंगा|करूँगी|करूंगी|करूँगा|करूंगा|सोच रही|सोच रहा|अगले हफ्ते|आज शाम|आज रात|kal|parson|jaungi|jaunga|karungi|karunga|soch rahi|soch raha|agle hafte|aaj shaam",
    hedge: "पता नहीं|याद नहीं|शायद|मालूम नहीं|भूल गई|भूल गया|भूल गयी|pata nahi|yaad nahi|shayad|maloom nahi|bhool gayi|bhool gaya",
    engage: "हाहा|हा हा|हाहाहा|धन्यवाद|शुक्रिया|आशीर्वाद|आप कैसे|तुम कैसे|haha|shukriya|dhanyavad|ashirwad|aap kaise",
  },
  "bn-IN": {
    self: "আমি|আমার|আমাকে|আমায়|আমাদের",
    neg: "ব্যথা|কষ্ট|ক্লান্ত|দুঃখ|একা|চিন্তা|ভয়|দুর্বল|অসুস্থ|কান্না|রাগ|বাজে|খারাপ|মাথা ঘুর",
    pos: "ভালো|ভাল|খুশি|আনন্দ|শান্তি|আরাম|সুন্দর|মজা|ভালোই",
    abs: "সবসময়|সব সময়|কখনো না|কখনও না|কিছুই না|কেউ না|কেউ আসেনি|একদম|পুরোপুরি",
    min: "ঠিক আছি|ঠিকই আছি|কিছু না|চিন্তা করো না|চিন্তা কোরো না|সব ঠিক|কোনো সমস্যা নেই",
    social: "প্রতিবেশী|বন্ধু|ছেলে|মেয়ে|নাতি|নাতনি|আত্মীয়|বউমা|জামাই|ভাই|বোন|স্বামী|স্ত্রী|দেখা করতে",
    future: "কাল|আগামীকাল|যাব|করব|ভাবছি|আসছে সপ্তাহ|আজ সন্ধ্যা|পরশু",
    hedge: "জানি না|মনে নেই|হয়তো|হয়ত|ভুলে গেছি|জানা নেই",
    engage: "হাহা|হা হা|ধন্যবাদ|আশীর্বাদ|তুমি কেমন|আপনি কেমন",
  },
  "ta-IN": {
    self: "நான்|என்|எனக்கு|என்னை|எனது|நானே",
    neg: "வலி|சோர்வு|சோர்ந்|கவலை|தனிமை|தனியாக|பயம்|பலவீனம்|உடம்பு சரியில்லை|அழுகை|கோபம்|மோசம்|வேதனை|தலைசுற்றல்",
    pos: "நல்ல|சந்தோஷம்|மகிழ்ச்சி|நிம்மதி|ஆறுதல்|சுவையாக|அருமை",
    abs: "எப்போதும்|ஒருபோதும்|எதுவும் இல்லை|யாரும் இல்லை|யாரும் வரவில்லை|முழுவதும்|முற்றிலும்",
    min: "நன்றாக இருக்கிறேன்|நல்லா இருக்கேன்|ஒன்றுமில்லை|ஒண்ணும் இல்லை|கவலைப்படாதே|கவலைப்படாதீங்க|பரவாயில்லை",
    social: "அண்டை வீட்டார்|பக்கத்து வீட்டு|நண்பர்|நண்பி|மகன்|மகள்|பேரன்|பேத்தி|உறவினர்|மருமகள்|மருமகன்|அண்ணன்|தம்பி|தங்கை|அக்கா|கணவர்|மனைவி|பார்க்க வந்",
    future: "நாளை|நாளைக்கு|போவேன்|செய்வேன்|யோசிக்கிறேன்|அடுத்த வாரம்|இன்று மாலை|நாளன்று",
    hedge: "தெரியவில்லை|தெரியாது|நினைவில்லை|ஞாபகம் இல்லை|ஒருவேளை|மறந்துவிட்டேன்",
    engage: "ஹாஹா|நன்றி|ஆசீர்வாதம்|நீங்கள் எப்படி|நீ எப்படி",
  },
  "te-IN": {
    self: "నేను|నా|నాకు|నన్ను|నాది|నేనే",
    neg: "నొప్పి|అలసట|అలసిపో|దుఃఖం|బాధ|ఒంటరి|ఆందోళన|భయం|బలహీనం|ఏడుపు|కోపం|చెడు|తలతిరుగ",
    pos: "మంచి|సంతోషం|ఆనందం|ప్రశాంతం|హాయి|రుచిగా|బాగుంది|బాగున్నా",
    abs: "ఎప్పుడూ|ఎప్పటికీ లేదు|ఏమీ లేదు|ఎవరూ లేరు|ఎవరూ రాలేదు|పూర్తిగా|అసలు",
    min: "బాగున్నాను|బాగానే ఉన్నాను|ఏమీ లేదు|ఏం కాదు|చింతించకు|పర్వాలేదు",
    social: "పొరుగు|స్నేహితుడు|స్నేహితురాలు|కొడుకు|కూతురు|మనవడు|మనవరాలు|బంధువు|కోడలు|అల్లుడు|అన్న|తమ్ముడు|అక్క|చెల్లి|భర్త|భార్య|చూడటానికి వచ్చ",
    future: "రేపు|వెళ్తాను|చేస్తాను|ఆలోచిస్తున్నాను|వచ్చే వారం|ఈ సాయంత్రం|ఎల్లుండి",
    hedge: "తెలియదు|గుర్తులేదు|గుర్తు లేదు|బహుశా|మర్చిపోయాను",
    engage: "హాహా|ధన్యవాదాలు|ఆశీర్వాదం|మీరు ఎలా ఉన్నారు",
  },
  "kn-IN": {
    self: "ನಾನು|ನನ್ನ|ನನಗೆ|ನನ್ನನ್ನು|ನಾನೇ",
    neg: "ನೋವು|ಸುಸ್ತು|ದುಃಖ|ಬೇಸರ|ಒಂಟಿ|ಚಿಂತೆ|ಭಯ|ದುರ್ಬಲ|ಅಳು|ಕೋಪ|ಕೆಟ್ಟ|ತಲೆ ಸುತ್ತ",
    pos: "ಒಳ್ಳೆಯ|ಸಂತೋಷ|ಖುಷಿ|ನೆಮ್ಮದಿ|ಆರಾಮ|ರುಚಿ|ಚೆನ್ನಾಗಿ",
    abs: "ಯಾವಾಗಲೂ|ಎಂದಿಗೂ ಇಲ್ಲ|ಏನೂ ಇಲ್ಲ|ಯಾರೂ ಇಲ್ಲ|ಯಾರೂ ಬಂದಿಲ್ಲ|ಸಂಪೂರ್ಣ|ಪೂರ್ತಿ",
    min: "ಚೆನ್ನಾಗಿದ್ದೇನೆ|ಚೆನ್ನಾಗಿದ್ದೀನಿ|ಏನೂ ಇಲ್ಲ|ಚಿಂತೆ ಮಾಡಬೇಡ|ಪರವಾಗಿಲ್ಲ",
    social: "ನೆರೆಹೊರೆ|ಗೆಳೆಯ|ಗೆಳತಿ|ಸ್ನೇಹಿತ|ಮಗ|ಮಗಳು|ಮೊಮ್ಮಗ|ಮೊಮ್ಮಗಳು|ಸಂಬಂಧಿ|ಸೊಸೆ|ಅಳಿಯ|ಅಣ್ಣ|ತಮ್ಮ|ಅಕ್ಕ|ತಂಗಿ|ಗಂಡ|ಹೆಂಡತಿ|ನೋಡಲು ಬಂ",
    future: "ನಾಳೆ|ಹೋಗುತ್ತೇನೆ|ಮಾಡುತ್ತೇನೆ|ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ|ಮುಂದಿನ ವಾರ|ಇಂದು ಸಂಜೆ|ನಾಡಿದ್ದು",
    hedge: "ಗೊತ್ತಿಲ್ಲ|ನೆನಪಿಲ್ಲ|ಬಹುಶಃ|ಮರೆತುಹೋಯ್ತು|ಮರೆತಿದ್ದೇನೆ",
    engage: "ಹಾಹಾ|ಧನ್ಯವಾದ|ಆಶೀರ್ವಾದ|ನೀವು ಹೇಗಿದ್ದೀರಿ",
  },
  "ml-IN": {
    self: "ഞാൻ|എന്റെ|എനിക്ക്|എന്നെ|ഞാനും",
    neg: "വേദന|ക്ഷീണം|സങ്കടം|ഒറ്റയ്ക്ക്|ഒറ്റപ്പെട|ആശങ്ക|ഭയം|ബലഹീനത|കരച്ചിൽ|ദേഷ്യം|മോശം|തലകറക്കം|വിഷമം",
    pos: "നല്ല|സന്തോഷം|ആനന്ദം|സമാധാനം|ആശ്വാസം|രുചി|കൊള്ളാം",
    abs: "എപ്പോഴും|ഒരിക്കലും|ഒന്നുമില്ല|ആരുമില്ല|ആരും വന്നില്ല|പൂർണ്ണമായും|തീരെ",
    min: "സുഖമാണ്|സുഖമായിരിക്കുന്നു|ഒന്നുമില്ല|പേടിക്കേണ്ട|സാരമില്ല|കുഴപ്പമില്ല",
    social: "അയൽക്കാര|അയൽവാസി|കൂട്ടുകാര|സുഹൃത്ത്|മകൻ|മകൾ|പേരക്കുട്ടി|ബന്ധു|മരുമകൾ|മരുമകൻ|ചേട്ടൻ|അനിയൻ|ചേച്ചി|ഭർത്താവ്|ഭാര്യ|കാണാൻ വന്ന",
    future: "നാളെ|പോകും|ചെയ്യും|ആലോചിക്കുന്നു|അടുത്ത ആഴ്ച|ഇന്ന് വൈകുന്നേരം|മറ്റന്നാൾ",
    hedge: "അറിയില്ല|ഓർമ്മയില്ല|ഒരുപക്ഷേ|മറന്നുപോയി",
    engage: "ഹഹ|നന്ദി|അനുഗ്രഹം|സുഖമാണോ",
  },
  "mr-IN": {
    self: "=मी|माझा|माझी|माझे|माझं|मला|मलाच|स्वतः",
    neg: "दुखणे|दुखत|वेदना|थकवा|थकल|उदास|एकटे|एकटी|काळजी|भीती|अशक्त|आजारी|रडू|राग|वाईट|चक्कर",
    pos: "छान|चांगले|चांगली|चांगलं|आनंद|खुश|समाधान|आराम|मजा|स्वादिष्ट",
    abs: "नेहमी|कधीच नाही|काहीच नाही|कोणीच नाही|कोणी आले नाही|पूर्णपणे|अजिबात",
    min: "मी ठीक आहे|ठीक आहे|काही नाही|काळजी करू नका|काळजी करू नको|सगळं ठीक",
    social: "शेजारी|मित्र|मैत्रीण|मुलगा|मुलगी|नातू|नात|नातेवाईक|सून|जावई|भाऊ|बहीण|नवरा|बायको|भेटायला आ",
    future: "उद्या|जाईन|करेन|विचार करत आहे|पुढच्या आठवड्यात|आज संध्याकाळी|परवा",
    hedge: "माहित नाही|माहीत नाही|आठवत नाही|कदाचित|विसरले|विसरलो",
    engage: "हाहा|धन्यवाद|आशीर्वाद|तुम्ही कसे आहात",
  },
  "gu-IN": {
    self: "=હું|મારું|મારા|મારી|મારે|મને|પોતે",
    neg: "દુખાવો|દુખ|થાક|ઉદાસ|એકલ|ચિંતા|ડર|નબળાઈ|બીમાર|રડ|ગુસ્સો|ખરાબ|ચક્કર",
    pos: "સરસ|સારું|સારી|આનંદ|ખુશ|શાંતિ|આરામ|મજા|સ્વાદિષ્ટ",
    abs: "હંમેશા|ક્યારેય નહીં|કંઈ નહીં|કોઈ નહીં|કોઈ આવ્યું નથી|સંપૂર્ણ|બિલકુલ",
    min: "હું ઠીક છું|ઠીક છું|કંઈ નથી|ચિંતા ન કરો|ચિંતા નહીં|બધું ઠીક",
    social: "પડોશી|મિત્ર|સહેલી|દીકરો|દીકરી|પૌત્ર|પૌત્રી|સગા|વહુ|જમાઈ|ભાઈ|બહેન|પતિ|પત્ની|મળવા આવ",
    future: "કાલે|જઈશ|કરીશ|વિચારું છું|આવતા અઠવાડિયે|આજે સાંજે|પરમદિવસે",
    hedge: "ખબર નથી|યાદ નથી|કદાચ|ભૂલી ગ",
    engage: "હાહા|આભાર|ધન્યવાદ|આશીર્વાદ|તમે કેમ છો",
  },
  "pa-IN": {
    self: "ਮੈਂ|ਮੈਨੂੰ|ਮੇਰਾ|ਮੇਰੀ|ਮੇਰੇ|ਆਪ",
    neg: "ਦਰਦ|ਥਕਾਵਟ|ਥੱਕ|ਉਦਾਸ|ਇਕੱਲ|ਚਿੰਤਾ|ਡਰ|ਕਮਜ਼ੋਰ|ਬਿਮਾਰ|ਰੋ|ਗੁੱਸਾ|ਮਾੜਾ|ਚੱਕਰ",
    pos: "ਚੰਗਾ|ਚੰਗੀ|ਖੁਸ਼|ਸੁਕੂਨ|ਆਰਾਮ|ਮਜ਼ਾ|ਸੁਆਦ|ਵਧੀਆ",
    abs: "ਹਮੇਸ਼ਾ|ਕਦੇ ਨਹੀਂ|ਕੁਝ ਨਹੀਂ|ਕੋਈ ਨਹੀਂ|ਕੋਈ ਨਹੀਂ ਆਇਆ|ਬਿਲਕੁਲ|ਪੂਰੀ ਤਰ੍ਹਾਂ",
    min: "ਠੀਕ ਹਾਂ|ਠੀਕ ਹੈ|ਕੁਝ ਨਹੀਂ|ਫ਼ਿਕਰ ਨਾ ਕਰੋ|ਫਿਕਰ ਨਾ ਕਰੋ|ਸਭ ਠੀਕ",
    social: "ਗੁਆਂਢੀ|ਦੋਸਤ|ਸਹੇਲੀ|ਪੁੱਤ|ਧੀ|ਪੋਤਾ|ਪੋਤੀ|ਰਿਸ਼ਤੇਦਾਰ|ਨੂੰਹ|ਜਵਾਈ|ਭਰਾ|ਭੈਣ|ਪਤੀ|ਪਤਨੀ|ਮਿਲਣ ਆ",
    future: "ਕੱਲ੍ਹ|ਜਾਵਾਂਗੀ|ਜਾਵਾਂਗਾ|ਕਰਾਂਗੀ|ਕਰਾਂਗਾ|ਸੋਚ ਰਹੀ|ਸੋਚ ਰਿਹਾ|ਅਗਲੇ ਹਫ਼ਤੇ|ਅੱਜ ਸ਼ਾਮ",
    hedge: "ਪਤਾ ਨਹੀਂ|ਯਾਦ ਨਹੀਂ|ਸ਼ਾਇਦ|ਭੁੱਲ ਗ",
    engage: "ਹਾਹਾ|ਧੰਨਵਾਦ|ਸ਼ੁਕਰੀਆ|ਅਸ਼ੀਰਵਾਦ|ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ",
  },
  "od-IN": {
    self: "ମୁଁ|ମୋର|ମୋତେ|=ମୋ",
    neg: "ଯନ୍ତ୍ରଣା|ବ୍ୟଥା|ଥକା|ଦୁଃଖ|ଏକୁଟିଆ|ଚିନ୍ତା|ଭୟ|ଦୁର୍ବଳ|ଅସୁସ୍ଥ|କାନ୍ଦ|ରାଗ|ଖରାପ|ମୁଣ୍ଡ ଘୂର",
    pos: "ଭଲ|ଖୁସି|ଆନନ୍ଦ|ଶାନ୍ତି|ଆରାମ|ସ୍ୱାଦିଷ୍ଟ",
    abs: "ସବୁବେଳେ|କେବେ ନୁହେଁ|କିଛି ନାହିଁ|କେହି ନାହାଁନ୍ତି|କେହି ଆସିଲେ ନାହିଁ|ପୂର୍ଣ୍ଣ ଭାବେ|ଏକଦମ୍",
    min: "ଠିକ୍ ଅଛି|ଭଲ ଅଛି|କିଛି ନାହିଁ|ଚିନ୍ତା କରନ୍ତୁ ନାହିଁ|ସବୁ ଠିକ୍",
    social: "ପଡ଼ୋଶୀ|ବନ୍ଧୁ|ପୁଅ|ଝିଅ|ନାତି|ନାତୁଣୀ|ସମ୍ପର୍କୀୟ|ବୋହୂ|ଜୁଆଁଇ|ଭାଇ|ଭଉଣୀ|ସ୍ୱାମୀ|ସ୍ତ୍ରୀ|ଦେଖା କରିବାକୁ ଆସ",
    future: "କାଲି|ଯିବି|କରିବି|ଭାବୁଛି|ଆସନ୍ତା ସପ୍ତାହ|ଆଜି ସନ୍ଧ୍ୟା|ପରହ",
    hedge: "ଜାଣେ ନାହିଁ|ମନେ ନାହିଁ|ହୁଏତ|ଭୁଲି ଯାଇଛି",
    engage: "ହାହା|ଧନ୍ୟବାଦ|ଆଶୀର୍ବାଦ|ଆପଣ କେମିତି ଅଛନ୍ତି",
  },
};

const cache = new Map();

export function compileList(str) {
  return str
    .split("|")
    .map((e) => e.trim())
    .filter(Boolean)
    .map((entry) => {
      const exact = entry.startsWith("=");
      const text = exact ? entry.slice(1) : entry;
      return { tokens: text.toLowerCase().split(/\s+/).filter(Boolean), exact };
    });
}

// Compiled lists for a language (cached). Unknown languages get English.
export function styleLists(lang) {
  const key = RAW[lang] ? lang : "en-IN";
  if (!cache.has(key)) {
    cache.set(key, Object.fromEntries(STYLE_KEYS.map((k) => [k, compileList(RAW[key][k] || "")])));
  }
  return cache.get(key);
}

export const TONE_LANGS = Object.keys(RAW);
