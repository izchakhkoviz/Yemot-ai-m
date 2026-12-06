import { ExtensionSettings, SystemVoices, FilterRule } from './types';

export const SETTING_DEFINITIONS: Array<{
  key: keyof Omit<ExtensionSettings, 'sysMsg'>;
  label: string;
  description: string;
  defaultPath: string;
  type: 'api' | 'playfile';
  badge: string;
}> = [
  {
    key: 'rec',
    label: 'שלוחת הקלטת הודעות (מודל AI חכם בלבד)',
    description: 'השלוחה הראשית בה המתקשרים מקליטים את הודעותיהם. מוגדרת תמיד כשלוחת AI חכמה (type=api) המעבירה את ההקלטה ישירות למודל הסינון והתמלול.',
    defaultPath: '1',
    type: 'api',
    badge: 'AI חכם בלבד'
  },
  {
    key: 'adm',
    label: 'שלוחה חכמה מאוחדת - ניהול כל המודלים (מענה AI + סינון פורומים)',
    description: 'שלוחת ניהול טלפונית אחת ויחידה המאפשרת להתקין ולשלוט בכל המודלים יחד: גם מודל מענה קולי חכם ובוט AI וגם מודל סינון וניהול פורומים.',
    defaultPath: '8',
    type: 'api',
    badge: 'שלוחה חכמה מאוחדת'
  },
  {
    key: 'tgtOk',
    label: 'שלוחת יעד להודעות מאושרות',
    description: 'השלוחה אליה מועברות מיידית הודעות שעברו את הסינון בהצלחה (לשמיעת המאזינים בקו).',
    defaultPath: '2',
    type: 'playfile',
    badge: 'השמעת קבצים'
  },
  {
    key: 'tgtPend',
    label: 'שלוחה להודעות הממתינות לאישור מנהל',
    description: 'שלוחה זמנית אליה נשלחות הודעות גבוליות או הודעות הדורשות אישור מנהל ידני בטלפון.',
    defaultPath: '3',
    type: 'playfile',
    badge: 'המתנה לאישור'
  },
  {
    key: 'arcOk',
    label: 'ארכיון הודעות שאושרו',
    description: 'שלוחת ארכיון לשמירת גיבוי של כל ההודעות שאושרו ופורסמו במערכת.',
    defaultPath: '9/1',
    type: 'playfile',
    badge: 'ארכיון גיבוי'
  },
  {
    key: 'arcNo',
    label: 'ארכיון הודעות שלא אושרו (נפסלו)',
    description: 'שלוחת ארכיון לשמירת ההקלטות המקוריות שנפסלו על ידי הסינון למעקב וביקורת.',
    defaultPath: '9/2',
    type: 'playfile',
    badge: 'ארכיון פסולים'
  },
];

export const DEFAULT_WORKER_URL =
  typeof window !== 'undefined' ? window.location.origin : '';

export const DEFAULT_EXTENSION_SETTINGS: ExtensionSettings = {
  rec: '',
  adm: '',
  tgtOk: '',
  tgtPend: '',
  arcOk: '',
  arcNo: '',
  sysMsg: 1012,
};

// קטלוג קולות גוגל (Gemini TTS) גברים ונשים
export const GEMINI_VOICES = {
  male: [
    { id: 'Charon', name: 'כארון (Charon)', desc: 'עמוק, סמכותי וברור', preview: 'שלום, זו דגימת קול של כארון מגוגל' },
    { id: 'Orus', name: 'אורוס (Orus)', desc: 'חם, נעים ובוגר', preview: 'שלום, זו דגימת קול של אורוס מגוגל' },
    { id: 'Fenrir', name: 'פנריר (Fenrir)', desc: 'דינמי, חד ואינפורמטיבי', preview: 'שלום, זו דגימת קול של פנריר מגוגל' },
    { id: 'Puck', name: 'פאק (Puck)', desc: 'צעיר, קליל וידידותי', preview: 'שלום, זו דגימת קול של פאק מגוגל' },
    { id: 'Iapetus', name: 'יאפטוס (Iapetus)', desc: 'מיושב, רגוע ונעים להאזנה', preview: 'שלום, זו דגימת קול של יאפטוס מגוגל' },
    { id: 'Algenib', name: 'אלג\'ניב (Algenib)', desc: 'צלול ומדויק', preview: 'שלום, זו דגימת קול של אלג\'ניב מגוגל' },
    { id: 'Rasalgethi', name: 'רסאלגטי (Rasalgethi)', desc: 'קול עמוק ורשמי', preview: 'שלום, זו דגימת קול של רסאלגטי מגוגל' },
    { id: 'Alnilam', name: 'אלנילאם (Alnilam)', desc: 'בטוח ויציב', preview: 'שלום, זו דגימת קול של אלנילאם מגוגל' },
    { id: 'Schedar', name: 'שדר (Schedar)', desc: 'איכות שידור גבוהה', preview: 'שלום, זו דגימת קול של שדר מגוגל' },
    { id: 'Umbriel', name: 'אומבריאל (Umbriel)', desc: 'אלגנטי ומאופק', preview: 'שלום, זו דגימת קול של אומבריאל מגוגל' },
  ],
  female: [
    { id: 'Zephyr', name: 'זפיר (Zephyr)', desc: 'רכה, בהירה ורהוטה', preview: 'שלום, זו דגימת קול של זפיר מגוגל' },
    { id: 'Kore', name: 'קורה (Kore)', desc: 'נעימה ומזמינה', preview: 'שלום, זו דגימת קול של קורה מגוגל' },
    { id: 'Leda', name: 'לדה (Leda)', desc: 'סמכותית וברורה', preview: 'שלום, זו דגימת קול של לדה מגוגל' },
    { id: 'Aoede', name: 'אאודה (Aoede)', desc: 'מלודית ומדויקת', preview: 'שלום, זו דגימת קול של אאודה מגוגל' },
    { id: 'Callirrhoe', name: 'קלירואה (Callirrhoe)', desc: 'חמה ורצינית', preview: 'שלום, זו דגימת קול של קלירואה מגוגל' },
    { id: 'Autonoe', name: 'אוטונואה (Autonoe)', desc: 'אלגנטית וברורה', preview: 'שלום, זו דגימת קול של אוטונואה מגוגל' },
    { id: 'Despina', name: 'דספינה (Despina)', desc: 'קול צעיר ורענן', preview: 'שלום, זו דגימת קול של דספינה מגוגל' },
  ],
};

// קטלוג קולות Edge TTS (חינמי ומהיר)
export const EDGE_VOICES = {
  male: [
    { id: 'he-IL-AvriNeural', name: 'אברי (עברית טבעי)', desc: 'קול גבר טבעי ומוביל בעברית', preview: 'שלום, זו דגימת הקול של אברי' },
    { id: 'en-US-AndrewMultilingualNeural', name: 'אנדרו (רב-לשוני)', desc: 'הקראה ברורה עם גוון רב-לשוני', preview: 'שלום, זו דגימת הקול של אנדרו' },
    { id: 'en-US-BrianMultilingualNeural', name: 'בריאן (רב-לשוני)', desc: 'סמכותי ומדויק', preview: 'שלום, זו דגימת הקול של בריאן' },
    { id: 'fr-FR-RemyMultilingualNeural', name: 'רמי (רב-לשוני)', desc: 'קול נעים ומעוגל', preview: 'שלום, זו דגימת הקול של רמי' },
  ],
  female: [
    { id: 'he-IL-HilaNeural', name: 'הילה (עברית טבעי)', desc: 'קול אישה טבעי ומוביל בעברית', preview: 'שלום, זו דגימת הקול של הילה' },
    { id: 'en-US-AvaMultilingualNeural', name: 'אווה (רב-לשוני)', desc: 'קול רהוט וחד', preview: 'שלום, זו דגימת הקול של אווה' },
    { id: 'en-US-EmmaMultilingualNeural', name: 'אמה (רב-לשוני)', desc: 'רכה ונעימה', preview: 'שלום, זו דגימת הקול של אמה' },
  ],
};

export const DEFAULT_SYSTEM_VOICES: SystemVoices = {
  menu: { mode: 'yemot' },
  msg: { mode: 'edge', ev: 'he-IL-AvriNeural' },
  rsn: { mode: 'edge', ev: 'he-IL-AvriNeural' },
};

export const INITIAL_FILTER_RULES: FilterRule[] = [
  {
    id: '1',
    k: 'topic',
    t: 'הקו מיועד לשיעורי תורה, הלכה יומית ודברי מוסר בלבד',
    d: 'כל הודעה העוסקת בשיעור תורה, לימוד יומי, פרשת שבוע או ענייני הלכה תאושר להשמעה.'
  },
  {
    id: '2',
    k: 'block',
    t: 'איסור מוחלט על לשון הרע, מחלוקת, שמות אנשים ופוליטיקה',
    d: 'הודעות המכילות ביקורת אישית, שמות של אישים ציבוריים, נושאים פוליטיים או מפלגתיים ייפסלו מיד.'
  },
  {
    id: '3',
    k: 'block',
    t: 'איסור פרסום מספרי טלפון, קישורים מסחריים ופרסומות',
    d: 'אין להקריא מספרי טלפון, פרסומים לעסקים או בקשות תרומה פרטיות ללא אישור.'
  },
  {
    id: '4',
    k: 'allow',
    t: 'מותר לפרסם שעות תפילה ומניינים בבתי כנסת',
    d: 'הודעות קצרות עם זמני מנייני שחרית, מנחה וערבית מותרות ומאושרות.'
  },
  {
    id: '5',
    k: 'notify',
    t: 'התראה למנהל בהודעה דחופה על לוויה או עצרת תפילה',
    l: '1',
    w: 'הודעה דחופה על לוויה, פטירה, עצרת תפילה המונית או קריאת תהילים'
  }
];

// אבטחת ניהול הרשאות
export const PERMISSIONS_REQUIRED_CODE = '217304104';
export const PERMISSIONS_REQUIRED_PASSWORD = '04104';

export const DEFAULT_EXTENSION_PERMISSION_CONFIG = {
  recAccess: 'all' as const,
  recRequirePin: false,
  recPinCode: '',
  admAccess: 'whitelist_and_pin' as const,
  admPinCode: '04104',
  tgtOkAccess: 'all' as const,
  blockUnknownCallers: false,
};

export const INITIAL_PHONE_PERMISSIONS = [
  {
    id: 'p1',
    phone: '0501234567',
    name: 'מנהל ראשי',
    role: 'admin' as const,
    notes: 'הרשאה מלאה לכל השלוחות ואישור הודעות טלפוני בשלוחה 8',
    addedAt: '25/10/2026',
    isActive: true,
  },
  {
    id: 'p2',
    phone: '0527654321',
    name: 'מוקדן הקלטות קבוע',
    role: 'recorder' as const,
    notes: 'מורשה הקלטה בשלוחה הראשית',
    addedAt: '25/10/2026',
    isActive: true,
  },
];



