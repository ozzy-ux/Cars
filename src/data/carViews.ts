export type ViewCategory = 'all' | 'orthographic' | 'perspective';

export type WorkflowId = 'blender-glb' | 'procedural';

export interface CarViewItem {
  id: string;
  angleCode: string;
  title: string;
  subtitle: string;
  category: Exclude<ViewCategory, 'all'>;
  categoryLabel: string;
  sourceLabel: string;
  isOriginal: boolean;
  aspectClass: string;
  imageUrl: string;
  modelingUse: string;
  notes: string;
  recommendedMirror?: boolean;
}

export interface PartFeasibility {
  id: string;
  partName: string;
  geometryMethod: string;
  materialApproach: string;
  difficulty: 'ساده' | 'متوسط' | 'ظریف';
  trianglesBlender: number;
  trianglesProcedural: number;
  note: string;
}

export interface WorkflowSummary {
  id: WorkflowId;
  label: string;
  recommended: boolean;
  summary: string;
  estimatedTime: string;
  drawCalls: string;
  visualFidelity: string;
  pros: string[];
  cons: string[];
}

export interface ReferenceNote {
  id: string;
  title: string;
  detail: string;
}

export const ORIGINAL_REFERENCE_URL =
  '/assets/aistudio/83afc4bdd600451e322b171340aa78e4_6a4e362d.jpg';

export const CAR_VIEWS: CarViewItem[] = [
  {
    id: 'front-ortho',
    angleCode: '0°',
    title: 'نمای روبرو (Front)',
    subtitle: 'ارتوگرافیک مستقیم و متقارن',
    category: 'orthographic',
    categoryLabel: 'ارتوگرافیک',
    sourceLabel: 'ساخته‌شده',
    isOriginal: false,
    aspectClass: 'aspect-[4/3]',
    imageUrl: '/src/assets/images/lowrider_front_view_1797922953131.jpg',
    modelingUse: 'مرجع اصلی عرض بدنه، چراغ‌های چهارگانه، جلوپنجره و سپر جلو',
    notes:
      'تقارن کامل چپ و راست، شیشه مات یاسی با انعکاس خطوط مورب بدون دیده شدن داخل کابین و لبه گل‌دار سقف.',
  },
  {
    id: 'side-profile',
    angleCode: '90°',
    title: 'نمای جانبی (Side Profile)',
    subtitle: 'پروفیل کامل از سمت راست',
    category: 'orthographic',
    categoryLabel: 'ارتوگرافیک',
    sourceLabel: 'ساخته‌شده',
    isOriginal: false,
    aspectClass: 'aspect-[16/9]',
    imageUrl: '/src/assets/images/lowrider_side_profile_1797922954157.jpg',
    modelingUse: 'تنظیم طول کل، شیب شیشه جلو، محل چرخ‌ها و گلگیر عقب',
    notes:
      'برای طرف مقابل (چپ) دقیقاً می‌توان این نما را به‌صورت آینه‌ای استفاده کرد. سایه بسیار محو صندلی داخل شیشه قابل صرف‌نظر است.',
    recommendedMirror: true,
  },
  {
    id: 'rear-ortho',
    angleCode: '180°',
    title: 'نمای پشت (Rear)',
    subtitle: 'ارتوگرافیک عقب و چراغ‌های سه‌گانه',
    category: 'orthographic',
    categoryLabel: 'ارتوگرافیک',
    sourceLabel: 'ساخته‌شده',
    isOriginal: false,
    aspectClass: 'aspect-[4/3]',
    imageUrl: '/src/assets/images/lowrider_rear_view_1797922956960.jpg',
    modelingUse: 'مدل‌سازی چراغ‌های دایره‌ای سه‌تایی، پلاک عقب، سپر و ستون C گل‌دار',
    notes:
      'الگوی کلاسیک ایمپالا ۶۴ با سه چراغ قرمز کرومی در هر طرف، نوار گل‌دار میانی و ستون‌های پهن پوشیده از گل رز.',
  },
  {
    id: 'top-ortho',
    angleCode: 'TOP',
    title: 'نمای بالا (Top-Down)',
    subtitle: 'ارتوگرافیک سقف، کاپوت و صندوق',
    category: 'orthographic',
    categoryLabel: 'ارتوگرافیک',
    sourceLabel: 'ساخته‌شده',
    isOriginal: false,
    aspectClass: 'aspect-[16/9]',
    imageUrl: '/src/assets/images/lowrider_top_view_1797922959546.jpg',
    modelingUse: 'طراحی خط برجسته کاپوت، نسبت عرض سقف و آماده‌سازی UV طرح گل سقف',
    notes:
      'فرم جعبه‌ای و صاف کاپوت و صندوق باعث می‌شود کشیدن مش در نرم‌افزار سه‌بعدی بسیار تمیز و کم‌چالش باشد.',
  },
  {
    id: 'rear-quarter',
    angleCode: '225°',
    title: 'نمای سه‌رخ عقب (Rear 3/4)',
    subtitle: 'اتصال بدنه جانبی به عقب و اگزوزها',
    category: 'perspective',
    categoryLabel: 'پرسپکتیو',
    sourceLabel: 'ساخته‌شده',
    isOriginal: false,
    aspectClass: 'aspect-[16/9]',
    imageUrl: '/src/assets/images/lowrider_rear_quarter_1797922957039.jpg',
    modelingUse: 'کنترل پیوستگی خط کروم دور بدنه، محل اگزوز دوقلو و عمق گلگیر عقب',
    notes:
      'نشان می‌دهد چطور نوار گل‌دار جانبی در گوشه عقب به قاب چراغ‌ها می‌رسد و چرخ عقب زیر دامن گلگیر پنهان می‌شود.',
  },
  {
    id: 'front-quarter-clean',
    angleCode: '35°',
    title: 'سه‌رخ جلو تمیز (بدون داخل)',
    subtitle: 'نسخه خالص خارجی منطبق بر مرجع',
    category: 'perspective',
    categoryLabel: 'پرسپکتیو',
    sourceLabel: 'ساخته‌شده',
    isOriginal: false,
    aspectClass: 'aspect-[16/9]',
    imageUrl: '/src/assets/images/lowrider_front_right_quarter_1797922956387.jpg',
    modelingUse: 'بررسی نهایی شیدر شیشه مات، نورپردازی و استنس هیدرولیکی جلو بالا',
    notes:
      'دقیقاً زاویه تصویر اصلی را با شیشه‌های کاملاً بازتابی و بدون نمایش صندلی و فرمان بازآفرینی کرده و واترمارک ندارد.',
    recommendedMirror: true,
  },
  {
    id: 'original-ref',
    angleCode: 'REF',
    title: 'تصویر مرجع اصلی (Pinterest)',
    subtitle: 'فایل ورودی کاربر قبل از تکمیل زوایا',
    category: 'perspective',
    categoryLabel: 'پرسپکتیو',
    sourceLabel: 'مرجع اصلی',
    isOriginal: true,
    aspectClass: 'aspect-[4/3]',
    imageUrl: ORIGINAL_REFERENCE_URL,
    modelingUse: 'الهام اصلی رنگ صورتی، تناسبات کاریکاتوری و حال‌و‌هوای نوری صحنه',
    notes:
      'در این فایل داخل کابین دیده می‌شود، اما طبق خواسته شما در نماهای جدید و مدل سه‌بعدی نیازی به ساخت داخل نیست.',
  },
];

export const PARTS_FEASIBILITY: PartFeasibility[] = [
  {
    id: 'body-chassis',
    partName: 'بدنه اصلی (کاپوت، درها، صندوق و گلگیر)',
    geometryMethod: 'جعبه اکسترودشده با لبه‌های Bevel نرم و قوس ساده گلگیر جلو',
    materialApproach: 'MeshPhysicalMaterial صورتی متالیک با clearcoat بالا',
    difficulty: 'ساده',
    trianglesBlender: 4200,
    trianglesProcedural: 2800,
    note: 'فرم بسیار کشیده و تخت است و انحنای پیچیده سوپرکار ندارد؛ یکی از راحت‌ترین فرم‌ها برای مدل‌سازی.',
  },
  {
    id: 'greenhouse-glass',
    partName: 'کابین بلند، شیشه‌ها و ستون‌های کروم',
    geometryMethod: 'هرم ناقص (ذوزنقه‌ای) با قاب باریک کروم و ستون پهن C',
    materialApproach: 'شیشه مات بازتابی گرادیانت یاسی (غیرشفاف)',
    difficulty: 'ساده',
    trianglesBlender: 1800,
    trianglesProcedural: 900,
    note: 'به دلیل حذف کامل فضای داخل، هیچ صندلی، فرمان، داشبورد یا مشکل مرتب‌سازی شفافیت (Alpha Sorting) ندارید.',
  },
  {
    id: 'floral-decals',
    partName: 'طرح گل‌دار سقف، ستون C و نوار جانبی',
    geometryMethod: 'تکستچر یکپارچه UV روی سقف، ستون و نوار کناری/عقبی',
    materialApproach: 'یک تکستچر Tileable ۱۰۲۴ یا ۲۰۴۸ پیکسلی رنگی',
    difficulty: 'ساده',
    trianglesBlender: 400,
    trianglesProcedural: 200,
    note: 'بهترین روش طراحی یک پترن گل رز یکدست و تکرارشونده است تا روی همه نماها کاملاً هماهنگ باشد.',
  },
  {
    id: 'front-grille-lights',
    partName: 'جلوپنجره شبکه‌ای، ۴ چراغ جلو و سپر کروم',
    geometryMethod: 'شبکه تخت با Bump/Normal Map به‌همراه ۴ سیلندر چراغ و سپر حجم‌دار',
    materialApproach: 'کروم فلزی (metalness: 1, roughness: 0.12) + چراغ بازتابی',
    difficulty: 'متوسط',
    trianglesBlender: 3600,
    trianglesProcedural: 2400,
    note: 'به‌جای مدل‌سازی تک‌تک میله‌های توری جلوپنجره، استفاده از تکستچر شفاف یا Bump عملکرد خیلی بالاتری دارد.',
  },
  {
    id: 'rear-fascia',
    partName: 'سپر عقب، ۶ چراغ دایره‌ای، پلاک و اگزوز دوقلو',
    geometryMethod: '۶ حلقه کروم با لنز قرمز، پلاک اکسترودشده و دو لوله کوتاه اگزوز',
    materialApproach: 'کروم + شیشه قرمز کمی روشن‌شونده (emissive)',
    difficulty: 'ساده',
    trianglesBlender: 2400,
    trianglesProcedural: 1600,
    note: 'بسیار منظم و متقارن است؛ حتی پلاک جلو و عقب می‌توانند از یک تکستچر مشترک استفاده کنند.',
  },
  {
    id: 'wire-wheels',
    partName: 'چرخ‌های کوچک پره‌ای (Wire-Spoke) و لاستیک دورسفید',
    geometryMethod: 'رینگ عمیق کرومی + حلقه لاستیک دورسفید + دیسک پره با Alpha Map',
    materialApproach: 'لاستیک مات تیره + دیسک پره‌ای متالیک/شفاف',
    difficulty: 'ظریف',
    trianglesBlender: 4800,
    trianglesProcedural: 3200,
    note: 'پره‌ها را با یک عکس Alpha/Normal Map شبیه‌سازی کنید تا با چند ده مثلث حس واقعی پره‌های لورایدر ایجاد شود.',
  },
];

export const WORKFLOW_OPTIONS: WorkflowSummary[] = [
  {
    id: 'blender-glb',
    recommended: true,
    label: 'پیشنهادی: Blender + خروجی GLB',
    summary:
      'مدل دقیق در Blender بر اساس ۴ نمای ارتوگرافیک ساخته شده و به‌صورت یک فایل سبک GLB (فشرده‌شده با Draco) وارد Three.js می‌شود.',
    estimatedTime: '۱ تا ۲ روز کاری',
    drawCalls: '۱۲ تا ۱۸',
    visualFidelity: 'بسیار بالا (نزدیک به تصویر مرجع)',
    pros: [
      'لبه‌های نرم و انحنای دقیق سپرهای کروم جلو و عقب',
      'UV تمیز برای طرح گل‌دار سقف، ستون‌ها و نوار جانبی',
      'حجم فایل پایین (حدود ۵۰۰ کیلوبایت تا ۱.۵ مگابایت با Draco)',
      'امکان اضافه کردن انیمیشن هیدرولیک بالا و پایین پریدن جلو در Three.js',
    ],
    cons: [
      'نیاز به یک مرحله مدل‌سازی اولیه در Blender یا ابزار مشابه',
    ],
  },
  {
    id: 'procedural',
    recommended: false,
    label: 'تمام‌کد: Three.js خالص (Procedural)',
    summary:
      'ساخت کل ماشین با ExtrudeGeometry، شکل‌های دو‌بعدی و تکستچرهای Canvas مستقیم داخل کد TypeScript بدون نیاز به فایل خارجی.',
    estimatedTime: '۴ تا ۸ ساعت',
    drawCalls: '۲۵ تا ۴۰',
    visualFidelity: 'کارتونی تمیز اما ساده‌تر',
    pros: [
      'بدون نیاز به نرم‌افزار سه‌بعدی خارجی یا بارگذاری مدل GLB',
      'تغییر لحظه‌ای رنگ بدنه، زاویه شیشه و ارتفاع هیدرولیک با پارامتر کد',
      'گزینه بسیار سریع برای نمونه اولیه یا انیمیشن سبک وب',
    ],
    cons: [
      'ظرافت سپرهای کرومی و گوشه گرد سقف به خوبی Blender در نمی‌آید',
      'هماهنگ کردن بافت گل‌دار روی انحنای ستون C زمان‌برتر است',
    ],
  },
];

export const REFERENCE_NOTES: ReferenceNote[] = [
  {
    id: 'note-mirror',
    title: 'یک‌دستی طرف چپ و راست',
    detail:
      'در نمای جانبی فقط یک سمت را مدل‌سازی کنید و با Mirror Modifier سمت دیگر را بسازید. در ابزار پیش‌نمایش بالا دکمه «آینه‌ای» برای بررسی همین موضوع قرار دارد.',
  },
  {
    id: 'note-badge',
    title: 'متن ریز روی صندوق عقب',
    detail:
      'در نمای سه‌رخ عقب، نوشته کرومی بسیار کوچک بالای صندوق کمی ناخواناست. در مدل‌سازی نهایی بهتر است آن را کاملاً حذف کنید یا با یک لوگو/نوار کروم تمیز جایگزین کنید.',
  },
  {
    id: 'note-floral-uv',
    title: 'بافت گل‌دار مشترک و یکدست',
    detail:
      'طرح گل‌های سقف و نوار جانبی در تصاویر ساخته‌شده کمی با هم فرق جزئی دارند. هنگام ساخت تکستچر در Three.js فقط یک فایل پترن گل رز باکیفیت بسازید و روی هر سه بخش بکشید.',
  },
  {
    id: 'note-lighting',
    title: 'نورپردازی استودیویی مشابه مرجع',
    detail:
      'برای گرفتن همان حس زنده صورتی و کروم براق، یک بک‌گراند گرادیانت مرجانی-نارنجی به همراه یک Environment Map (HDRI استودیویی نرم) در Three.js کافی است.',
  },
];
