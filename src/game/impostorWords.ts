import type { Language } from '../types/duoplay';
import {
  IMPOSTOR_CATEGORY_ORDER,
  type ImpostorCategoryChoice,
  type ImpostorCategoryId,
} from './impostorTypes';

export interface LocalizedText {
  fr: string;
  en: string;
  ar: string;
}

export interface ImpostorWordPair {
  id: string;
  categoryId: ImpostorCategoryId;
  secret: LocalizedText;
  intruder: LocalizedText;
  crewClues: {
    fr: [string, string];
    en: [string, string];
    ar: [string, string];
  };
  intruderClues: {
    fr: [string, string];
    en: [string, string];
    ar: [string, string];
  };
}

export const IMPOSTOR_WORD_BANK: readonly ImpostorWordPair[] = [
  // =========================================================================
  // 1. JOBS & PROFESSIONS (Métiers / المهن)
  // =========================================================================
  {
    id: 'jobs_doctor',
    categoryId: 'jobs',
    secret: { fr: 'Médecin', en: 'Doctor', ar: 'طبيب' },
    intruder: { fr: 'Infirmier', en: 'Nurse', ar: 'ممرض' },
    crewClues: {
      fr: ['Écrit des ordonnances illisibles', 'A toujours un stéthoscope'],
      en: ['Writes unreadable prescriptions', 'Always carries a stethoscope'],
      ar: ['يكتب وصفات لا تُقرأ', 'لا يفارقه السماعة الطبية'],
    },
    intruderClues: {
      fr: ['Fait les piqûres avec le sourire', 'Travaille souvent en garde de nuit'],
      en: ['Gives injections with a smile', 'Checks patients all night'],
      ar: ['يعطي الحقن بابتسامة', 'يتابع المرضى طوال الليل'],
    },
  },
  {
    id: 'jobs_pilot',
    categoryId: 'jobs',
    secret: { fr: 'Pilote', en: 'Pilot', ar: 'طيار' },
    intruder: { fr: 'Astronaute', en: 'Astronaut', ar: 'رائد فضاء' },
    crewClues: {
      fr: ['Regarde les nuages depuis le cockpit', 'Annonce la météo avant d’atterrir'],
      en: ['Watches clouds from the cockpit', 'Announces landing weather'],
      ar: ['يشاهد الغيوم من قمرة القيادة', 'يعلن عن الهبوط بالميكروفون'],
    },
    intruderClues: {
      fr: ['Flotte très loin au-dessus de la Terre', 'Porte une grosse combinaison blanche'],
      en: ['Floats far above the Earth', 'Wears a bulky white helmet'],
      ar: ['يطير بعيداً فوق الأرض', 'يرتدي بدلة بيضاء ضخمة'],
    },
  },
  {
    id: 'jobs_chef',
    categoryId: 'jobs',
    secret: { fr: 'Chef Cuisinier', en: 'Chef', ar: 'طباخ' },
    intruder: { fr: 'Boulanger', en: 'Baker', ar: 'خباز' },
    crewClues: {
      fr: ['Goûte la sauce dix fois', 'Règne sur les casseroles chaudes'],
      en: ['Tastes the sauce ten times', 'Rules over sizzling pans'],
      ar: ['يتذوق المرقة عشر مرات', 'ملك القدور والبهارات'],
    },
    intruderClues: {
      fr: ['Se lève avant le soleil pour la farine', 'Tout sent bon le four chaud'],
      en: ['Wakes up before dawn with flour', 'Smells like a warm oven'],
      ar: ['يستيقظ قبل الفجر مع الدقيق', 'رائحة الفرن الساخن تلاحقه'],
    },
  },
  {
    id: 'jobs_police',
    categoryId: 'jobs',
    secret: { fr: 'Policier', en: 'Police Officer', ar: 'شرطي' },
    intruder: { fr: 'Pompier', en: 'Firefighter', ar: 'إطفائي' },
    crewClues: {
      fr: ['Allume la sirène bleue', 'Vérifie tes papiers au rond-point'],
      en: ['Flashes blue sirens', 'Checks your license on the road'],
      ar: ['يشغل الصفارة الزرقاء', 'يطلب أوراق السيارة عند المدار'],
    },
    intruderClues: {
      fr: ['Arrive vite avec une grande échelle', 'N’a jamais peur de la fumée'],
      en: ['Rushes in with a giant ladder', 'Never afraid of thick smoke'],
      ar: ['يصل بسرعة بسلم طويل', 'لا يخاف من الدخان والحرارة'],
    },
  },
  {
    id: 'jobs_lawyer',
    categoryId: 'jobs',
    secret: { fr: 'Avocat', en: 'Lawyer', ar: 'محامي' },
    intruder: { fr: 'Juge', en: 'Judge', ar: 'قاضي' },
    crewClues: {
      fr: ['Parle vite en robe noire', 'Défend son client coûte que coûte'],
      en: ['Argues fast in a black robe', 'Defends a client no matter what'],
      ar: ['يترافع بحماس ببذلة سوداء', 'يدافع عن موكله بكل قوة'],
    },
    intruderClues: {
      fr: ['Tape fort avec un marteau en bois', 'A toujours le dernier mot'],
      en: ['Bangs a wooden gavel', 'Always has the final word'],
      ar: ['يطرق بمطرقة خشبية', 'كلمته هي الأخيرة دائماً'],
    },
  },
  {
    id: 'jobs_footballer',
    categoryId: 'jobs',
    secret: { fr: 'Footballeur', en: 'Footballer', ar: 'لاعب كرة قدم' },
    intruder: { fr: 'Entraîneur', en: 'Coach', ar: 'مدرب' },
    crewClues: {
      fr: ['Célèbre en glissant sur les genoux', 'Court 90 minutes sur l’herbe'],
      en: ['Slides on knees after scoring', 'Runs 90 minutes on grass'],
      ar: ['يحتفل بالانزلاق على العشب', 'يركض تسعين دقيقة كاملة'],
    },
    intruderClues: {
      fr: ['Crie beaucoup sur la ligne de touche', 'Dessine des flèches tactiques'],
      en: ['Shouts from the sideline', 'Draws tactical arrows on a board'],
      ar: ['يصرخ كثيراً بجانب الملعب', 'يرسم الخطط على السبورة'],
    },
  },
  {
    id: 'jobs_architect',
    categoryId: 'jobs',
    secret: { fr: 'Architecte', en: 'Architect', ar: 'مهندس معماري' },
    intruder: { fr: 'Menuisier', en: 'Carpenter', ar: 'نجار' },
    crewClues: {
      fr: ['Dessine des plans avant les murs', 'Adore les maquettes miniatures'],
      en: ['Draws blueprints before walls exist', 'Loves miniature building models'],
      ar: ['يرسم التصاميم قبل البناء', 'يعشق المجسمات الهندسية'],
    },
    intruderClues: {
      fr: ['Sent toujours la sciure de bois', 'Mesure deux fois avant de couper'],
      en: ['Always smells like fresh sawdust', 'Measures twice before sawing'],
      ar: ['رائحة الخشب في ورشته دائماً', 'يقيس مرتين قبل القص'],
    },
  },
  {
    id: 'jobs_singer',
    categoryId: 'jobs',
    secret: { fr: 'Chanteur', en: 'Singer', ar: 'مغني' },
    intruder: { fr: 'DJ', en: 'DJ', ar: 'دي جي' },
    crewClues: {
      fr: ['Échauffe sa voix avant la scène', 'Fait chanter toute la foule'],
      en: ['Warms up vocals before stage', 'Gets the whole crowd singing'],
      ar: ['يسخن صوته قبل المسرح', 'يجعل الجمهور يردد معه'],
    },
    intruderClues: {
      fr: ['Ne lâche jamais son casque audio', 'Enchaîne les remix toute la nuit'],
      en: ['Never drops the headphones', 'Drops beat switches all night'],
      ar: ['لا ينزع السماعات عن أذنه', 'يشعل الحفل بالإيقاعات'],
    },
  },
  {
    id: 'jobs_barber',
    categoryId: 'jobs',
    secret: { fr: 'Coiffeur', en: 'Barber', ar: 'حلاق' },
    intruder: { fr: 'Tailleur', en: 'Tailor', ar: 'خياط' },
    crewClues: {
      fr: ['Demande toujours si c’est assez court', 'Manie ciseaux et miroir'],
      en: ['Always asks if it is short enough', 'Works fast with scissors and mirror'],
      ar: ['يسألك دائماً كيف تريد القصة', 'بارع بالمقص والمرآة'],
    },
    intruderClues: {
      fr: ['Garde un mètre autour du cou', 'Ajuste les manches au millimètre'],
      en: ['Keeps a measuring tape on the neck', 'Fits sleeves to the millimeter'],
      ar: ['يضع شريط القياس حول عنقه', 'يضبط المقاسات بدقة عالية'],
    },
  },
  {
    id: 'jobs_teacher',
    categoryId: 'jobs',
    secret: { fr: 'Instituteur', en: 'Teacher', ar: 'معلم' },
    intruder: { fr: 'Professeur', en: 'Professor', ar: 'أستاذ جامعي' },
    crewClues: {
      fr: ['Corrige des copies au stylo rouge', 'Demande le silence en classe'],
      en: ['Grades notebooks with red ink', 'Asks the classroom for quiet'],
      ar: ['يصحح الدفاتر بالقلم الأحمر', 'يطلب الهدوء داخل القسم'],
    },
    intruderClues: {
      fr: ['Donne des cours en amphithéâtre', 'Aime les longs exposés complexes'],
      en: ['Speaks in a huge lecture hall', 'Assigns thick research papers'],
      ar: ['يشرح في مدرج كبير', 'يحب الأبحاث والكتب السميكة'],
    },
  },

  // =========================================================================
  // 2. MUSIC GENRES (Musique / الموسيقى)
  // =========================================================================
  {
    id: 'music_chaabi',
    categoryId: 'music',
    secret: { fr: 'Chaâbi', en: 'Chaâbi', ar: 'الشعبي' },
    intruder: { fr: 'Gnawa', en: 'Gnawa', ar: 'كناوة' },
    crewClues: {
      fr: ['Impossible de rester assis au mariage', 'Violon et ambiance de fête'],
      en: ['Impossible to sit still at a wedding', 'Fast violin party energy'],
      ar: ['مستحيل تجلس في العرس معه', 'الكمان وأجواء الفرح المغربي'],
    },
    intruderClues: {
      fr: ['Rythme hypnotique avec qraqeb', 'Célèbre festival à Essaouira'],
      en: ['Hypnotic metal castanets groove', 'Iconic Essaouira festival vibe'],
      ar: ['إيقاع القراقب الساحر', 'مشهور جداً في مهرجان الصويرة'],
    },
  },
  {
    id: 'music_rap',
    categoryId: 'music',
    secret: { fr: 'Rap', en: 'Rap', ar: 'الراب' },
    intruder: { fr: 'Hip-Hop', en: 'Hip-Hop', ar: 'الهيب هوب' },
    crewClues: {
      fr: ['Des rimes rapides et des punchlines', 'Flow tranchant sur la basse'],
      en: ['Fast rhymes and sharp punchlines', 'Heavy flow on booming bass'],
      ar: ['قوافي سريعة وكلمات قوية', 'إيقاع ثقيل وحماسي'],
    },
    intruderClues: {
      fr: ['Culture urbaine et breakdance', 'Graffiti, sneakers et beatbox'],
      en: ['Street culture and breakdancing', 'Graffiti, sneakers, and beatbox'],
      ar: ['ثقافة الشارع والرقص الحر', 'إيقاعات وستايل شبابي'],
    },
  },
  {
    id: 'music_rai',
    categoryId: 'music',
    secret: { fr: 'Raï', en: 'Raï', ar: 'الراي' },
    intruder: { fr: 'Pop', en: 'Pop', ar: 'البوب' },
    crewClues: {
      fr: ['Synthé mythique et voix pleine d’émotion', 'Parfait pour rouler fenêtres ouvertes'],
      en: ['Iconic synth and emotional vocals', 'Made for cruising with windows down'],
      ar: ['أورغ مميز وصوت كله إحساس', 'مثالي للسفر في السيارة'],
    },
    intruderClues: {
      fr: ['Refrains ultra faciles à retenir', 'Passe en boucle à la radio'],
      en: ['Super catchy chorus everywhere', 'Plays non-stop on every radio'],
      ar: ['ألحان خفيفة تعلق في الرأس', 'تُسمع في كل الإذاعات'],
    },
  },
  {
    id: 'music_jazz',
    categoryId: 'music',
    secret: { fr: 'Jazz', en: 'Jazz', ar: 'الجاز' },
    intruder: { fr: 'Blues', en: 'Blues', ar: 'البلوز' },
    crewClues: {
      fr: ['Saxophone et improvisation libre', 'Ambiance café tamisé la nuit'],
      en: ['Saxophone and classy improvisation', 'Cozy late-night lounge vibe'],
      ar: ['ساكسفون وارتجال راقٍ', 'أجواء مقهى هادئ في الليل'],
    },
    intruderClues: {
      fr: ['Guitare mélancolique pleine d’âme', 'Raconte des histoires de cœur'],
      en: ['Soulful emotional guitar bends', 'Tells heartfelt stories'],
      ar: ['غيتار حزين ومليء بالإحساس', 'يحكي قصصاً من القلب'],
    },
  },
  {
    id: 'music_rock',
    categoryId: 'music',
    secret: { fr: 'Rock', en: 'Rock', ar: 'الروك' },
    intruder: { fr: 'Métal', en: 'Metal', ar: 'الميتال' },
    crewClues: {
      fr: ['Guitare électrique et veste en cuir', 'On lève les mains en concert'],
      en: ['Electric guitar and leather jackets', 'Hands up in a stadium concert'],
      ar: ['غيتار كهربائي وحماس كبير', 'موسيقى الحفلات الصاخبة'],
    },
    intruderClues: {
      fr: ['Batterie ultra rapide et volume au max', 'Secoue la tête non-stop'],
      en: ['Blazing drums at max volume', 'Non-stop headbanging energy'],
      ar: ['طبول سريعة جداً وصوت عالٍ', 'طاقة قوية وصاخبة للغاية'],
    },
  },
  {
    id: 'music_reggae',
    categoryId: 'music',
    secret: { fr: 'Reggae', en: 'Reggae', ar: 'الريغي' },
    intruder: { fr: 'Afrobeat', en: 'Afrobeat', ar: 'الأفروبيت' },
    crewClues: {
      fr: ['Ambiance soleil et cool attitude', 'Rythme posé façon Jamaïque'],
      en: ['Pure sunshine chill vibes', 'Laid-back Jamaican groove'],
      ar: ['أجواء شمس وهدوء تام', 'إيقاع مسترخي وإيجابي'],
    },
    intruderClues: {
      fr: ['Percussions entraînantes pour danser', 'Fait bouger les épaules direct'],
      en: ['Infectious dancefloor percussion', 'Makes shoulders move instantly'],
      ar: ['إيقاعات أفريقية للرقص', 'تجعلك تتحرك فوراً'],
    },
  },
  {
    id: 'music_classical',
    categoryId: 'music',
    secret: { fr: 'Classique', en: 'Classical', ar: 'الموسيقى الكلاسيكية' },
    intruder: { fr: 'Opéra', en: 'Opera', ar: 'الأوبرا' },
    crewClues: {
      fr: ['Grand orchestre et baguette du chef', 'Piano et violons élégants'],
      en: ['Grand orchestra and conductor baton', 'Timeless piano and violins'],
      ar: ['أوركسترا كبيرة وعزف راقٍ', 'بيانو وكمان بهدوء وأناقة'],
    },
    intruderClues: {
      fr: ['Voix si puissante qu’elle brise le verre', 'Chant dramatique en costume'],
      en: ['Voice powerful enough to rattle glass', 'Dramatic theatrical singing'],
      ar: ['صوت قوي جداً ومثير للدراما', 'غناء مسرحي بملابس فخمة'],
    },
  },
  {
    id: 'music_andalusian',
    categoryId: 'music',
    secret: { fr: 'Andalous', en: 'Andalusian', ar: 'الطرب الأندلسي' },
    intruder: { fr: 'Malhoun', en: 'Malhoun', ar: 'الملحون' },
    crewClues: {
      fr: ['Oud, poésie et raffinement royal', 'Évoque les patios anciens'],
      en: ['Oud, poetry, and royal elegance', 'Feels like a historic courtyard'],
      ar: ['عود وشعر وأصالة عريقة', 'أجواء الرياضات التاريخية'],
    },
    intruderClues: {
      fr: ['Longs poèmes chantés pleins d’histoire', 'Patrimoine populaire marocain'],
      en: ['Sung storytelling poems of heritage', 'Beloved traditional Moroccan art'],
      ar: ['قصائد طويلة تُغنى بإحساس', 'تراث شعبي مغربي أصيل'],
    },
  },
  {
    id: 'music_techno',
    categoryId: 'music',
    secret: { fr: 'Techno', en: 'Techno', ar: 'التكنو' },
    intruder: { fr: 'House', en: 'House', ar: 'الهاوس' },
    crewClues: {
      fr: ['Lumières néon et tempo hypnotique', 'Boum-boum futuriste jusqu’à l’aube'],
      en: ['Neon lasers and hypnotic tempo', 'Futuristic beats until sunrise'],
      ar: ['أضواء نيون وإيقاع إلكتروني سريع', 'موسيقى السهر حتى الفجر'],
    },
    intruderClues: {
      fr: ['Groove solaire au bord de la piscine', 'Tempo dansant et mélodique'],
      en: ['Sunny poolside dance groove', 'Uplifting melodic club beat'],
      ar: ['إيقاع خفيف ومبهج للرقص', 'مثالي لأجواء الصيف'],
    },
  },
  {
    id: 'music_salsa',
    categoryId: 'music',
    secret: { fr: 'Salsa', en: 'Salsa', ar: 'السالسا' },
    intruder: { fr: 'Tango', en: 'Tango', ar: 'التانغو' },
    crewClues: {
      fr: ['Trompettes joyeuses et pas très rapides', 'Se danse à deux en tournoyant'],
      en: ['Joyful brass and speedy footwork', 'Spinning partner dance'],
      ar: ['إيقاع لاتيني سريع ومفرح', 'رقصة ثنائية مليئة بالحركة'],
    },
    intruderClues: {
      fr: ['Regard intense et pas très élégants', 'Accordéon passionné d’Argentine'],
      en: ['Intense gaze and dramatic steps', 'Passionate Argentine accordion'],
      ar: ['نظرة حادة وخطوات أنيقة', 'موسيقى شغوفة من الأرجنتين'],
    },
  },

  // =========================================================================
  // 3. LIVING THINGS & ANIMALS (Animaux & Êtres / الكائنات والحيوانات)
  // =========================================================================
  {
    id: 'living_eagle',
    categoryId: 'living',
    secret: { fr: 'Aigle', en: 'Eagle', ar: 'نسر' },
    intruder: { fr: 'Faucon', en: 'Falcon', ar: 'صقر' },
    crewClues: {
      fr: ['Roi majestueux des hautes montagnes', 'Voit tout depuis le ciel'],
      en: ['Majestic king of mountain peaks', 'Spots anything from the sky'],
      ar: ['ملك قمم الجبال العالية', 'يرى كل شيء من السماء'],
    },
    intruderClues: {
      fr: ['Plonge en piqué à vitesse éclair', 'Sait chasser avec une précision folle'],
      en: ['Dives down at lightning speed', 'Hunts with razor precision'],
      ar: ['ينقض بسرعة البرق', 'صياد ماهر وسريع جداً'],
    },
  },
  {
    id: 'living_lion',
    categoryId: 'living',
    secret: { fr: 'Lion', en: 'Lion', ar: 'أسد' },
    intruder: { fr: 'Tigre', en: 'Tiger', ar: 'نمر' },
    crewClues: {
      fr: ['Fait la sieste comme un roi', 'A une crinière impressionnante'],
      en: ['Naps like absolute royalty', 'Wears a massive golden mane'],
      ar: ['ينام وكأنه ملك الغابة', 'له لبدة ذهبية ضخمة'],
    },
    intruderClues: {
      fr: ['Rayures orange et noires stylées', 'Chasse silencieusement dans la jungle'],
      en: ['Bold orange and black stripes', 'Stalks silently in the jungle'],
      ar: ['مخطط بالبرتقالي والأسود', 'يتسلل بصمت في الأدغال'],
    },
  },
  {
    id: 'living_human',
    categoryId: 'living',
    secret: { fr: 'Humain', en: 'Human', ar: 'إنسان' },
    intruder: { fr: 'Robot', en: 'Robot', ar: 'روبوت' },
    crewClues: {
      fr: ['A besoin de café le lundi matin', 'Rigole, rêve et fait des erreurs'],
      en: ['Needs coffee on Monday morning', 'Laughs, dreams, and makes mistakes'],
      ar: ['يحتاج قهوة صباح الإثنين', 'يضحك ويحلم ويخطئ أحياناً'],
    },
    intruderClues: {
      fr: ['Ne fatigue jamais mais veut sa batterie', 'Fait des calculs en une seconde'],
      en: ['Never gets tired if charged up', 'Calculates in a split second'],
      ar: ['لا يتعب ما دامت بطاريته ممتلئة', 'يحسب كل شيء في ثانية'],
    },
  },
  {
    id: 'living_dolphin',
    categoryId: 'living',
    secret: { fr: 'Dauphin', en: 'Dolphin', ar: 'دلفين' },
    intruder: { fr: 'Requin', en: 'Shark', ar: 'قرش' },
    crewClues: {
      fr: ['Saute joyeusement au-dessus des vagues', 'Très malin et adore jouer'],
      en: ['Leaps playfully over ocean waves', 'Super smart and friendly'],
      ar: ['يقفز بفرح فوق الأمواج', 'ذكي جداً ويحب اللعب'],
    },
    intruderClues: {
      fr: ['Son aileron fait sortir tout le monde de l’eau', 'A beaucoup trop de dents'],
      en: ['Its fin empties the whole beach', 'Has way too many sharp teeth'],
      ar: ['زعنفته تخيف الجميع في البحر', 'له أسنان حادة كثيرة'],
    },
  },
  {
    id: 'living_cat',
    categoryId: 'living',
    secret: { fr: 'Chat', en: 'Cat', ar: 'قط' },
    intruder: { fr: 'Renard', en: 'Fox', ar: 'ثعلب' },
    crewClues: {
      fr: ['Se croit propriétaire du canapé', 'Ronronne puis t’ignore'],
      en: ['Thinks it owns the whole couch', 'Purrs loudly then ignores you'],
      ar: ['يظن أنه صاحب البيت كله', 'يحب النوم فوق الأريكة'],
    },
    intruderClues: {
      fr: ['Queue rousse touffue et regard rusé', 'Malin dans les contes de forêt'],
      en: ['Fluffy orange tail and sly grin', 'Famous for being super clever'],
      ar: ['ذيل برتقالي كثيف وذكاء حاد', 'مشهور بالمكر في القصص'],
    },
  },
  {
    id: 'living_owl',
    categoryId: 'living',
    secret: { fr: 'Hibou', en: 'Owl', ar: 'بومة' },
    intruder: { fr: 'Perroquet', en: 'Parrot', ar: 'ببغاء' },
    crewClues: {
      fr: ['Dort le jour et sort la nuit', 'Tourne sa tête de façon dingue'],
      en: ['Sleeps all day and stays up late', 'Turns its head almost all around'],
      ar: ['ينام نهاراً ويسهر ليلاً', 'يدير رأسه بطريقة عجيبة'],
    },
    intruderClues: {
      fr: ['Répète tous tes secrets trop fort', 'Plumes de toutes les couleurs'],
      en: ['Repeats all your secrets out loud', 'Covered in bright rainbow feathers'],
      ar: ['يكرر كلامك بصوت عالٍ', 'ريشه مليء بالألوان الزاهية'],
    },
  },
  {
    id: 'living_camel',
    categoryId: 'living',
    secret: { fr: 'Chameau', en: 'Camel', ar: 'جمل' },
    intruder: { fr: 'Cheval', en: 'Horse', ar: 'حصان' },
    crewClues: {
      fr: ['Traverserait le Sahara sans souci', 'A un air très fier dans les dunes'],
      en: ['Cruises across the Sahara with ease', 'Looks unbothered in the dunes'],
      ar: ['يعبر الصحراء بصبر كبير', 'رفيق الكثبان الرملية'],
    },
    intruderClues: {
      fr: ['Galope vite avec élégance', 'Star de la Tbourida'],
      en: ['Gallops fast with pure grace', 'Hero of noble races'],
      ar: ['يركض بسرعة ورشاقة', 'نجم التبوريدة الأصيل'],
    },
  },
  {
    id: 'living_wolf',
    categoryId: 'living',
    secret: { fr: 'Loup', en: 'Wolf', ar: 'ذئب' },
    intruder: { fr: 'Chien', en: 'Dog', ar: 'كلب' },
    crewClues: {
      fr: ['Hurle sous la pleine lune', 'Vit toujours avec sa meute'],
      en: ['Howls under the full moon', 'Always sticks with the pack'],
      ar: ['يعوي تحت ضوء القمر', 'يعيش دائماً مع القطيع'],
    },
    intruderClues: {
      fr: ['Remue la queue dès que tu rentres', 'Meilleur ami ultra fidèle'],
      en: ['Wags its tail the second you arrive', 'Most loyal best friend'],
      ar: ['يفرح فوراً عند عودتك', 'أوفى صديق للإنسان'],
    },
  },
  {
    id: 'living_bee',
    categoryId: 'living',
    secret: { fr: 'Abeille', en: 'Bee', ar: 'نحلة' },
    intruder: { fr: 'Papillon', en: 'Butterfly', ar: 'فراشة' },
    crewClues: {
      fr: ['Travaille dur pour quelque chose de sucré', 'Rayures jaunes et noires qui bourdonnent'],
      en: ['Works hard to make something sweet', 'Buzzing yellow and black stripes'],
      ar: ['تعمل بجد لصنع شيء حلو', 'مخططة بالأصفر والأسود'],
    },
    intruderClues: {
      fr: ['Vole doucement de fleur en fleur', 'Ailes colorées très légères'],
      en: ['Flutters softly from flower to flower', 'Delicate colorful wings'],
      ar: ['تتنقل برقة بين الزهور', 'أجنحتها ملونة وجميلة'],
    },
  },
  {
    id: 'living_penguin',
    categoryId: 'living',
    secret: { fr: 'Pingouin', en: 'Penguin', ar: 'بطريق' },
    intruder: { fr: 'Canard', en: 'Duck', ar: 'بطة' },
    crewClues: {
      fr: ['Toujours en smoking noir et blanc', 'Glisse sur le ventre sur la glace'],
      en: ['Always dressed in a tuxedo', 'Belly-slides across the ice'],
      ar: ['يرتدي بدلة سوداء وبيضاء دائماً', 'يتزحلق على الجليد'],
    },
    intruderClues: {
      fr: ['Adore nager dans l’étang du parc', 'Fait coin-coin dès qu’il y a du pain'],
      en: ['Loves floating on a park pond', 'Quacks loudly for breadcrumbs'],
      ar: ['يحب السباحة في البحيرة', 'يصيح فرحاً عند رؤية الطعام'],
    },
  },

  // =========================================================================
  // 4. ROLES & PEOPLE (Personnages & Rôles / شخصيات وأدوار)
  // =========================================================================
  {
    id: 'roles_bride',
    categoryId: 'roles',
    secret: { fr: 'Mariée', en: 'Bride', ar: 'عروس' },
    intruder: { fr: 'Reine', en: 'Queen', ar: 'ملكة' },
    crewClues: {
      fr: ['Star absolue d’une grande fête', 'Tout le monde prend sa robe en photo'],
      en: ['Main star of a huge celebration', 'Everyone photographs the outfit'],
      ar: ['نجمة الحفل الكبيرة', 'الجميع يلتقط الصور معها'],
    },
    intruderClues: {
      fr: ['Porte une couronne dans un palais', 'Fait signe de la main au balcon'],
      en: ['Wears a royal crown in a palace', 'Waves gracefully from a balcony'],
      ar: ['ترتدي التاج داخل القصر', 'تحيي الجميع من الشرفة'],
    },
  },
  {
    id: 'roles_king',
    categoryId: 'roles',
    secret: { fr: 'Roi', en: 'King', ar: 'ملك' },
    intruder: { fr: 'Sultan', en: 'Sultan', ar: 'سلطان' },
    crewClues: {
      fr: ['Pièce la plus importante aux échecs', 'S’assoit sur un grand trône'],
      en: ['Most important piece in chess', 'Sits high on a golden throne'],
      ar: ['أهم قطعة في لعبة الشطرنج', 'يجلس على عرش فخم'],
    },
    intruderClues: {
      fr: ['Dirige un palais des Mille et Une Nuits', 'Entouré de tapis et de trésors'],
      en: ['Rules a palace from Arabian Nights', 'Surrounded by royal carpets'],
      ar: ['يحكم قصراً أسطورياً فخماً', 'محاط بالكنوز والزرابي'],
    },
  },
  {
    id: 'roles_grandpa',
    categoryId: 'roles',
    secret: { fr: 'Grand-père', en: 'Grandpa', ar: 'الجد' },
    intruder: { fr: 'Oncle', en: 'Uncle', ar: 'العم' },
    crewClues: {
      fr: ['Raconte des histoires du bon vieux temps', 'Te glisse un billet en secret'],
      en: ['Tells stories from the old days', 'Secretly slips you pocket money'],
      ar: ['يحكي قصص الزمن الجميل', 'يعطيك مصروفاً بالسر'],
    },
    intruderClues: {
      fr: ['Fait toujours les blagues à table', 'Débarque avec un grand sourire'],
      en: ['Tells the loudest jokes at dinner', 'Shows up with goofy energy'],
      ar: ['صاحب النكت على طاولة العشاء', 'يضحك الجميع بحضوره'],
    },
  },
  {
    id: 'roles_mom',
    categoryId: 'roles',
    secret: { fr: 'Maman', en: 'Mom', ar: 'الأم' },
    intruder: { fr: 'Tante', en: 'Aunt', ar: 'الخالة' },
    crewClues: {
      fr: ['Retrouve en 2 secondes ce que tu cherchais', 'A un sixième sens incroyable'],
      en: ['Finds what you lost in two seconds', 'Has an unbeatable sixth sense'],
      ar: ['تجد ما أضعته في ثانيتين', 'لديها حاسة سادسة عجيبة'],
    },
    intruderClues: {
      fr: ['T’apporte des gâteaux quand elle passe', 'Toujours prête à papoter autour du thé'],
      en: ['Brings treats whenever visiting', 'Always ready to chat over tea'],
      ar: ['تحضر الحلويات عند زيارتها', 'تحب السوالف مع كأس الشاي'],
    },
  },
  {
    id: 'roles_baby',
    categoryId: 'roles',
    secret: { fr: 'Bébé', en: 'Baby', ar: 'رضيع' },
    intruder: { fr: 'Enfant', en: 'Kid', ar: 'طفل' },
    crewClues: {
      fr: ['Réveille toute la maison à 3h du matin', 'Ne lâche jamais sa tétine'],
      en: ['Wakes the whole house at 3 AM', 'Never lets go of the pacifier'],
      ar: ['يوقظ البيت كله في الثالثة فجراً', 'لا يفارق اللهاية أبداً'],
    },
    intruderClues: {
      fr: ['Pose cent questions à la minute', 'Court partout dans le salon'],
      en: ['Asks a hundred questions a minute', 'Runs around with endless energy'],
      ar: ['يسأل مئة سؤال في الدقيقة', 'يركض بطاقة لا تنتهي'],
    },
  },
  {
    id: 'roles_superhero',
    categoryId: 'roles',
    secret: { fr: 'Super-héros', en: 'Superhero', ar: 'بطل خارق' },
    intruder: { fr: 'Ninja', en: 'Ninja', ar: 'نينجا' },
    crewClues: {
      fr: ['Sauve la ville avant le dîner', 'Porte souvent une cape stylée'],
      en: ['Saves the city before dinner', 'Rocks a dramatic flying cape'],
      ar: ['ينقذ المدينة قبل العشاء', 'يرتدي عباءة طائرة شهيرة'],
    },
    intruderClues: {
      fr: ['Disparaît dans un nuage de fumée', 'Marche sur les toits sans un bruit'],
      en: ['Vanishes in a puff of smoke', 'Runs on rooftops without a sound'],
      ar: ['يختفي في سحابة دخان', 'يمشي فوق الأسطح بلا صوت'],
    },
  },
  {
    id: 'roles_pirate',
    categoryId: 'roles',
    secret: { fr: 'Pirate', en: 'Pirate', ar: 'قرصان' },
    intruder: { fr: 'Viking', en: 'Viking', ar: 'فايكنغ' },
    crewClues: {
      fr: ['Cherche une croix rouge sur une carte', 'Navigue avec un drapeau noir'],
      en: ['Hunts for a red X on a map', 'Sails under a black flag'],
      ar: ['يبحث عن الكنز على الخريطة', 'يبحر براية سوداء'],
    },
    intruderClues: {
      fr: ['Grande barbe et drakkar nordique', 'N’a jamais froid en mer'],
      en: ['Big beard and wooden longship', 'Never gets cold at sea'],
      ar: ['لحية كبيرة وسفينة خشبية', 'لا يهاب البرد والأمواج'],
    },
  },
  {
    id: 'roles_detective',
    categoryId: 'roles',
    secret: { fr: 'Détective', en: 'Detective', ar: 'محقق' },
    intruder: { fr: 'Espion', en: 'Spy', ar: 'جاسوس' },
    crewClues: {
      fr: ['Cherche des indices avec une loupe', 'Résout toujours le mystère final'],
      en: ['Checks clues with a magnifying glass', 'Always cracks the final mystery'],
      ar: ['يبحث عن الأدلة بالعدسة المكبرة', 'يحل اللغز دائماً في النهاية'],
    },
    intruderClues: {
      fr: ['Lunettes noires et mission secrète', 'Change d’identité en un clin d’œil'],
      en: ['Dark shades and secret gadgets', 'Changes identity in a blink'],
      ar: ['نظارات سوداء ومهمة سرية', 'يتخفى ببراعة عالية'],
    },
  },
  {
    id: 'roles_magician',
    categoryId: 'roles',
    secret: { fr: 'Magicien', en: 'Magician', ar: 'ساحر' },
    intruder: { fr: 'Clown', en: 'Clown', ar: 'مهرج' },
    crewClues: {
      fr: ['Sort un lapin de son chapeau', 'Fait disparaître ta carte'],
      en: ['Pulls a rabbit out of a hat', 'Makes your chosen card vanish'],
      ar: ['يخرج أرنباً من القبعة', 'يخفي الورقة أمام عينيك'],
    },
    intruderClues: {
      fr: ['Gros nez rouge et chaussures géantes', 'Fait rire tout le chapiteau'],
      en: ['Big red nose and giant shoes', 'Makes the whole circus laugh'],
      ar: ['أنف أحمر وأحذية عملاقة', 'يضحك الجميع بحركاته'],
    },
  },
  {
    id: 'roles_tourist',
    categoryId: 'roles',
    secret: { fr: 'Touriste', en: 'Tourist', ar: 'سائح' },
    intruder: { fr: 'Explorateur', en: 'Explorer', ar: 'مستكشف' },
    crewClues: {
      fr: ['Prend 500 photos en une journée', 'A toujours une carte ou un guide'],
      en: ['Takes 500 photos in one afternoon', 'Always holding a souvenir bag'],
      ar: ['يلتقط مئات الصور في يوم واحد', 'يحمل الكاميرا والهدايا التذكارية'],
    },
    intruderClues: {
      fr: ['Part avec une boussole dans l’inconnu', 'Rêve de découvrir une île cachée'],
      en: ['Heads into the wild with a compass', 'Dreams of discovering new lands'],
      ar: ['يحمل البوصلة نحو المجهول', 'يعشق اكتشاف الأماكن البعيدة'],
    },
  },

  // =========================================================================
  // 5. FOOD & DRINKS (Cuisine & Boissons / الأكل والمشروبات)
  // =========================================================================
  {
    id: 'food_tajine',
    categoryId: 'food',
    secret: { fr: 'Tajine', en: 'Tajine', ar: 'طاجين' },
    intruder: { fr: 'Couscous', en: 'Couscous', ar: 'كسكس' },
    crewClues: {
      fr: ['Mijote doucement sous un chapeau en argile', 'On trempe le pain chaud dedans'],
      en: ['Simmers slowly under a clay cone', 'Best eaten by dipping warm bread'],
      ar: ['يطهى على مهل في الفخار', 'تغمس فيه الخبز الساخن'],
    },
    intruderClues: {
      fr: ['Roi incontesté du vendredi midi', 'Des milliers de petits grains dorés'],
      en: ['Undisputed king of Friday lunch', 'Fluffy golden steamed grains'],
      ar: ['سيد مائدة يوم الجمعة', 'حبات ذهبية مع الخضر اللذيذة'],
    },
  },
  {
    id: 'food_pizza',
    categoryId: 'food',
    secret: { fr: 'Pizza', en: 'Pizza', ar: 'بيتزا' },
    intruder: { fr: 'Burger', en: 'Burger', ar: 'برغر' },
    crewClues: {
      fr: ['Arrive ronde dans une boîte carrée', 'Se partage en parts triangulaires'],
      en: ['Arrives round inside a square box', 'Shared in cheesy triangles'],
      ar: ['دائرية وتأتي في علبة مربعة', 'تُقسم إلى مثلثات بالجبن'],
    },
    intruderClues: {
      fr: ['Empilé haut entre deux pains moelleux', 'Souvent accompagné de frites'],
      en: ['Stacked tall between soft buns', 'Best friend of crispy fries'],
      ar: ['طبقات شهية بين خبزتين', 'لا يحلو إلا مع البطاطس المقلية'],
    },
  },
  {
    id: 'food_tea',
    categoryId: 'food',
    secret: { fr: 'Thé à la menthe', en: 'Mint Tea', ar: 'أتاي بالنعناع' },
    intruder: { fr: 'Café', en: 'Coffee', ar: 'قهوة' },
    crewClues: {
      fr: ['Versé de très haut pour faire la mousse', 'Sert d’accueil dans chaque maison'],
      en: ['Poured from high up for foam', 'Warm welcome in every home'],
      ar: ['يُصب من الأعلى لصنع الرغوة', 'رمز الضيافة في كل بيت'],
    },
    intruderClues: {
      fr: ['Sauve les matins difficiles', 'Odeur grillée irrésistible'],
      en: ['Saves sleepy early mornings', 'Rich roasted aroma'],
      ar: ['ينقذ الصباحات الصعبة', 'رائحته المحمصة لا تُقاوم'],
    },
  },
  {
    id: 'food_croissant',
    categoryId: 'food',
    secret: { fr: 'Croissant', en: 'Croissant', ar: 'كرواسون' },
    intruder: { fr: 'Msemen', en: 'Msemen', ar: 'مسمن' },
    crewClues: {
      fr: ['Croustille et met des miettes partout', 'Forme de demi-lune dorée'],
      en: ['Flaky golden crescent pastry', 'Leaves crumbs everywhere'],
      ar: ['مقرمش وشكله مثل الهلال', 'رفيق الفطور الصباحي'],
    },
    intruderClues: {
      fr: ['Carré feuilleté délicieux avec du miel', 'Cuit chaud sur la poêle'],
      en: ['Layered square flatbread with honey', 'Served warm off the griddle'],
      ar: ['مربع مورق ولذيذ مع العسل', 'يُؤكل ساخناً مع الشاي'],
    },
  },
  {
    id: 'food_sushi',
    categoryId: 'food',
    secret: { fr: 'Sushi', en: 'Sushi', ar: 'سوشي' },
    intruder: { fr: 'Tacos', en: 'Tacos', ar: 'طاكوس' },
    crewClues: {
      fr: ['Se mange avec des baguettes et sauce soja', 'Petits rouleaux venus du Japon'],
      en: ['Eaten with chopsticks and soy sauce', 'Neat little rolls from Japan'],
      ar: ['يُؤكل بعيدان الأكل وصلصة الصويا', 'لفائف صغيرة من اليابان'],
    },
    intruderClues: {
      fr: ['Bien garni, grillé et rempli de sauce', 'Difficile à finir sans tacher'],
      en: ['Packed tight, toasted, and saucy', 'Ultimate late-night street snack'],
      ar: ['محشو ومقرمش ومليء بالصلصة', 'وجبة سريعة يحبها الجميع'],
    },
  },
  {
    id: 'food_icecream',
    categoryId: 'food',
    secret: { fr: 'Glace', en: 'Ice Cream', ar: 'مثلجات' },
    intruder: { fr: 'Gâteau', en: 'Cake', ar: 'كيكة' },
    crewClues: {
      fr: ['Il faut la finir avant qu’elle ne fonde', 'Parfait quand il fait très chaud'],
      en: ['Eat it fast before it melts', 'Best treat on a sunny day'],
      ar: ['يجب أكلها قبل أن تذوب', 'منعشة جداً في أيام الصيف'],
    },
    intruderClues: {
      fr: ['On souffle des bougies dessus', 'Toujours coupé en belles tranches'],
      en: ['Gets topped with birthday candles', 'Always sliced for celebrations'],
      ar: ['نضع عليها الشموع في الأعياد', 'تُقطع إلى شرائح للحفل'],
    },
  },
  {
    id: 'food_orangejuice',
    categoryId: 'food',
    secret: { fr: 'Jus d’orange', en: 'Orange Juice', ar: 'عصير البرتقال' },
    intruder: { fr: 'Citronnade', en: 'Lemonade', ar: 'عصير الليمون' },
    crewClues: {
      fr: ['Pressé frais au petit-déjeuner', 'Plein de vitamine C bien sucrée'],
      en: ['Freshly squeezed at breakfast', 'Sweet glass full of vitamin C'],
      ar: ['طازج على مائدة الفطور', 'غني بالفيتامين ولونه مشرق'],
    },
    intruderClues: {
      fr: ['Jaune, glacé et un peu acidulé', 'Super rafraîchissant en été'],
      en: ['Zesty, icy, and slightly tangy', 'Ultra refreshing summer cooler'],
      ar: ['بارد ومنعش وفيه حموضة خفيفة', 'مثالي لأيام الحر'],
    },
  },
  {
    id: 'food_chocolate',
    categoryId: 'food',
    secret: { fr: 'Chocolat', en: 'Chocolate', ar: 'شوكولاتة' },
    intruder: { fr: 'Miel', en: 'Honey', ar: 'عسل' },
    crewClues: {
      fr: ['Impossible de manger un seul carré', 'Noir, au lait ou noisette'],
      en: ['Impossible to eat just one square', 'Comes dark, milk, or crunchy'],
      ar: ['مستحيل تأكل قطعة واحدة فقط', 'يحبها الصغار والكبار'],
    },
    intruderClues: {
      fr: ['Doré, collant et 100% naturel', 'Délicieux dans un pot en verre'],
      en: ['Golden, sticky, and all-natural', 'Sweet treasure in a glass jar'],
      ar: ['ذهبي وطبيعي وحلو المذاق', 'كنز لذيذ في برطمان زجاجي'],
    },
  },

  // =========================================================================
  // 6. PLACES & TRAVEL (Lieux & Voyages / أماكن وسفر)
  // =========================================================================
  {
    id: 'places_beach',
    categoryId: 'places',
    secret: { fr: 'Plage', en: 'Beach', ar: 'الشاطئ' },
    intruder: { fr: 'Piscine', en: 'Swimming Pool', ar: 'المسبح' },
    crewClues: {
      fr: ['On retrouve du sable dans ses chaussures', 'Parasols et bruit des vagues'],
      en: ['You bring sand home in your shoes', 'Umbrellas and ocean waves'],
      ar: ['الرمل يبقى في حذائك بعد العودة', 'مظلات وصوت الأمواج'],
    },
    intruderClues: {
      fr: ['Eau bleu turquoise très calme', 'On plonge depuis le bord'],
      en: ['Calm crystal-blue water', 'Diving in off the tiled edge'],
      ar: ['ماء أزرق هادئ وصافٍ', 'قفز وسباحة في الصيف'],
    },
  },
  {
    id: 'places_desert',
    categoryId: 'places',
    secret: { fr: 'Désert', en: 'Desert', ar: 'الصحراء' },
    intruder: { fr: 'Forêt', en: 'Forest', ar: 'الغابة' },
    crewClues: {
      fr: ['Coucher de soleil doré sur les dunes', 'Nuit remplie d’étoiles silencieuses'],
      en: ['Golden sunsets over tall dunes', 'Quiet star-filled night skies'],
      ar: ['غروب ذهبي فوق الكثبان', 'سماء مليئة بالنجوم ليلاً'],
    },
    intruderClues: {
      fr: ['Ombre fraîche et chants d’oiseaux', 'Des arbres géants à perte de vue'],
      en: ['Cool shade and birds singing', 'Tall green trees everywhere'],
      ar: ['ظل بارد وزقزقة العصافير', 'أشجار كثيفة وخضراء'],
    },
  },
  {
    id: 'places_airport',
    categoryId: 'places',
    secret: { fr: 'Aéroport', en: 'Airport', ar: 'المطار' },
    intruder: { fr: 'Gare', en: 'Train Station', ar: 'محطة القطار' },
    crewClues: {
      fr: ['Valises sur tapis roulant et passeport', 'Tout le monde regarde le tableau d’embarquement'],
      en: ['Luggage belts and passport stamps', 'Checking the boarding gate screen'],
      ar: ['حقائب وجواز سفر وبوابة الصعود', 'الجميع يراقب شاشة الرحلات'],
    },
    intruderClues: {
      fr: ['On court sur le quai avant le sifflet', 'Des rails à perte de vue'],
      en: ['Rushing to the platform before departure', 'Long tracks stretching out'],
      ar: ['تصل للرصيف قبل الصافرة', 'سكك حديدية ومسافرون'],
    },
  },
  {
    id: 'places_cinema',
    categoryId: 'places',
    secret: { fr: 'Cinéma', en: 'Cinema', ar: 'السينما' },
    intruder: { fr: 'Théâtre', en: 'Theater', ar: 'المسرح' },
    crewClues: {
      fr: ['Le pop-corn finit avant le film', 'Écran géant dans le noir complet'],
      en: ['Popcorn is gone before the movie starts', 'Giant glowing screen in the dark'],
      ar: ['ينتهي الفشار قبل بداية الفيلم', 'شاشة عملاقة في الظلام'],
    },
    intruderClues: {
      fr: ['Rideau rouge et acteurs juste devant toi', 'Applaudissements en direct'],
      en: ['Red velvet curtain and live actors', 'Standing ovation in person'],
      ar: ['ستار أحمر وممثلون أمامك مباشرة', 'تصفيق حي في القاعة'],
    },
  },
  {
    id: 'places_stadium',
    categoryId: 'places',
    secret: { fr: 'Stade', en: 'Stadium', ar: 'الملعب' },
    intruder: { fr: 'Salle de sport', en: 'Gym', ar: 'قاعة الرياضة' },
    crewClues: {
      fr: ['Des milliers de supporters qui chantent', 'Projecteurs géants le soir de match'],
      en: ['Thousands of cheering fans', 'Huge floodlights on match night'],
      ar: ['آلاف المشجعين يهتفون معاً', 'أضواء كاشفة في ليالي المباريات'],
    },
    intruderClues: {
      fr: ['Haltères, miroirs et bonne résolution', 'On compte ses répétitions'],
      en: ['Weights, mirrors, and workout playlists', 'Counting every last rep'],
      ar: ['أثقال ومرايا وحماس للتمرين', 'كل يوم تمرين جديد'],
    },
  },
  {
    id: 'places_marrakech',
    categoryId: 'places',
    secret: { fr: 'Marrakech', en: 'Marrakech', ar: 'مراكش' },
    intruder: { fr: 'Paris', en: 'Paris', ar: 'باريس' },
    crewClues: {
      fr: ['Murs ocre rouge et palmiers ensoleillés', 'Ambiance magique sur la grande place'],
      en: ['Warm red walls and sunny palms', 'Magical square bustling at dusk'],
      ar: ['المدينة الحمراء والنخيل والشمس', 'ساحة ساحرة لا تنام'],
    },
    intruderClues: {
      fr: ['Monument de fer célèbre qui scintille', 'Cafés en terrasse au bord du fleuve'],
      en: ['Famous sparkling iron tower', 'Sidewalk cafes by the river'],
      ar: ['برج حديدي شهير يلمع ليلاً', 'مدينة الأضواء والمقاهي'],
    },
  },
  {
    id: 'places_school',
    categoryId: 'places',
    secret: { fr: 'École', en: 'School', ar: 'المدرسة' },
    intruder: { fr: 'Bibliothèque', en: 'Library', ar: 'المكتبة' },
    crewClues: {
      fr: ['La sonnerie de la récré est la meilleure', 'Cartables et tableau devant la classe'],
      en: ['Recess bell is the best sound', 'Backpacks and desks in rows'],
      ar: ['جرس الاستراحة أجمل صوت', 'محافظ وسبورة وأصدقاء'],
    },
    intruderClues: {
      fr: ['Chut ! Interdit de parler fort ici', 'Des étagères pleines de livres'],
      en: ['Shhh! Whispering only inside', 'Endless shelves of quiet books'],
      ar: ['ممنوع الصوت العالي هنا', 'رفوف طويلة مليئة بالكتب'],
    },
  },
  {
    id: 'places_hospital',
    categoryId: 'places',
    secret: { fr: 'Hôpital', en: 'Hospital', ar: 'المستشفى' },
    intruder: { fr: 'Pharmacie', en: 'Pharmacy', ar: 'الصيدلية' },
    crewClues: {
      fr: ['Couloirs blancs ouverts 24h/24', 'Ambulances devant l’entrée'],
      en: ['Bright hallways open 24/7', 'Ambulances outside the entrance'],
      ar: ['مفتوح ليلاً ونهاراً للطوارئ', 'سيارات الإسعاف عند الباب'],
    },
    intruderClues: {
      fr: ['Croix verte lumineuse dans la rue', 'On y passe avec son ordonnance'],
      en: ['Glowing green cross on the street', 'Quick stop with a prescription'],
      ar: ['علامة خضراء مضيئة في الشارع', 'نشتري منها الدواء بالوصفة'],
    },
  },
];

export const IMPOSTOR_BLUFF_CLUES: Record<Language, readonly string[]> = {
  fr: [
    'C’est vraiment un grand classique !',
    'Tout le monde connaît ça très bien…',
    'J’y pense souvent le week-end !',
    'Franchement, c’est évident non ?',
    'Tu vois direct l’ambiance !',
    'Ça met tout de suite dans le thème !',
  ],
  en: [
    'Honestly, that is a total classic!',
    'Everyone here knows this one well…',
    'Definitely gives a super familiar vibe!',
    'Come on, it is pretty obvious right?',
    'You can picture it immediately!',
    'Total everyday legend if you ask me!',
  ],
  ar: [
    'بصراحة هذا شيء معروف جداً!',
    'الجميع يعرفه بدون أي شك…',
    'فكرت فيه منذ اللحظة الأولى!',
    'واضح جداً، لا يحتاج شرحاً!',
    'يعطي أجواء مميزة دائماً!',
    'موجود في بال الجميع اليوم!',
  ],
};

export function getWordPairById(wordPairId: string): ImpostorWordPair {
  return IMPOSTOR_WORD_BANK.find((p) => p.id === wordPairId) ?? IMPOSTOR_WORD_BANK[0];
}

export function getWordPairsByCategory(categoryId: ImpostorCategoryId): ImpostorWordPair[] {
  return IMPOSTOR_WORD_BANK.filter((p) => p.categoryId === categoryId);
}

export function nextImpostorSeed(seed: number): number {
  const s = (Math.imul(seed | 0, 1664525) + 1013904223) >>> 0;
  return s === 0 ? 1337 : s;
}

export function pickWordPairForCategory(
  categoryChoice: ImpostorCategoryChoice,
  seed: number,
): { pair: ImpostorWordPair; nextSeed: number } {
  const s1 = nextImpostorSeed(seed);
  const categoryId: ImpostorCategoryId =
    categoryChoice === 'random'
      ? IMPOSTOR_CATEGORY_ORDER[s1 % IMPOSTOR_CATEGORY_ORDER.length]
      : categoryChoice;
  const pool = getWordPairsByCategory(categoryId);
  const s2 = nextImpostorSeed(s1);
  const pair = pool[s2 % pool.length] ?? IMPOSTOR_WORD_BANK[0];
  return { pair, nextSeed: s2 };
}

/**
 * Picks 6 unique wordPairIds from the same category (1 true secret word + 5 decoys),
 * deterministically shuffled so the caught Impostor can attempt a Last Chance steal.
 */
export function buildLastChanceOptions(
  categoryId: ImpostorCategoryId,
  truePairId: string,
  seed: number,
): { optionIds: string[]; nextSeed: number } {
  const pool = getWordPairsByCategory(categoryId);
  const decoys = pool.filter((p) => p.id !== truePairId).map((p) => p.id);

  let s = nextImpostorSeed(seed);
  // Deterministic Fisher-Yates on decoys
  for (let i = decoys.length - 1; i > 0; i -= 1) {
    s = nextImpostorSeed(s);
    const j = s % (i + 1);
    const tmp = decoys[i];
    decoys[i] = decoys[j];
    decoys[j] = tmp;
  }

  const chosen = [truePairId, ...decoys.slice(0, 5)];
  // Shuffle final 6 choices
  for (let i = chosen.length - 1; i > 0; i -= 1) {
    s = nextImpostorSeed(s);
    const j = s % (i + 1);
    const tmp = chosen[i];
    chosen[i] = chosen[j];
    chosen[j] = tmp;
  }

  return { optionIds: chosen, nextSeed: s };
}
