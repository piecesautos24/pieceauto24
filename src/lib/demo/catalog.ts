// ⚠️ DEMO DATA — for development only. Everything created from this file is flagged isDemo=true
// (products, suppliers) and the DEMO connector never contacts any real supplier.
// References below are illustrative and must not be used as real fitment data.

export type DemoEngine = {
  name: string;
  code?: string;
  fuel: "PETROL" | "DIESEL" | "HYBRID";
  cc: number;
  hp: number;
  from: number;
  to?: number;
  tags: string[];
};
export type DemoModel = { name: string; series?: string; from: number; to?: number; chassis: string; engines: DemoEngine[] };
export type DemoBrand = { name: string; popular?: boolean; models: DemoModel[] };

export const DEMO_VEHICLES: DemoBrand[] = [
  {
    name: "Volkswagen",
    popular: true,
    models: [
      { name: "Golf VII", series: "Golf", from: 2012, to: 2020, chassis: "MQB_A", engines: [
        { name: "1.6 TDI", code: "CLHA", fuel: "DIESEL", cc: 1598, hp: 110, from: 2012, to: 2020, tags: ["VAG_16TDI"] },
        { name: "2.0 TDI", code: "CRBC", fuel: "DIESEL", cc: 1968, hp: 150, from: 2012, to: 2020, tags: ["VAG_20TDI"] },
        { name: "1.4 TSI", code: "CMBA", fuel: "PETROL", cc: 1395, hp: 125, from: 2012, to: 2018, tags: ["VAG_14TSI"] },
      ] },
      { name: "Polo V (6R)", series: "Polo", from: 2009, to: 2017, chassis: "PQ25", engines: [
        { name: "1.2 TSI", code: "CBZA", fuel: "PETROL", cc: 1197, hp: 90, from: 2009, to: 2017, tags: ["VAG_12TSI"] },
        { name: "1.6 TDI", code: "CAYB", fuel: "DIESEL", cc: 1598, hp: 90, from: 2009, to: 2014, tags: ["VAG_16TDI"] },
      ] },
      { name: "Passat B8", series: "Passat", from: 2014, chassis: "MQB_B", engines: [
        { name: "2.0 TDI", code: "CRLB", fuel: "DIESEL", cc: 1968, hp: 150, from: 2014, tags: ["VAG_20TDI"] },
      ] },
    ],
  },
  {
    name: "Peugeot",
    popular: true,
    models: [
      { name: "208 I", series: "208", from: 2012, to: 2019, chassis: "PSA_PF1", engines: [
        { name: "1.2 PureTech", code: "HMZ", fuel: "PETROL", cc: 1199, hp: 82, from: 2012, to: 2019, tags: ["PSA_12PT"] },
        { name: "1.6 HDi", code: "9HP", fuel: "DIESEL", cc: 1560, hp: 92, from: 2012, to: 2015, tags: ["PSA_16HDI"] },
      ] },
      { name: "301", series: "301", from: 2012, chassis: "PSA_PF1", engines: [
        { name: "1.6 HDi", code: "9HP", fuel: "DIESEL", cc: 1560, hp: 92, from: 2012, tags: ["PSA_16HDI"] },
        { name: "1.6 VTi", code: "NFP", fuel: "PETROL", cc: 1587, hp: 115, from: 2012, tags: ["PSA_16VTI"] },
      ] },
      { name: "308 II", series: "308", from: 2013, to: 2021, chassis: "PSA_EMP2", engines: [
        { name: "1.6 BlueHDi", code: "BHY", fuel: "DIESEL", cc: 1560, hp: 120, from: 2014, to: 2021, tags: ["PSA_16HDI"] },
        { name: "1.2 PureTech", code: "HNY", fuel: "PETROL", cc: 1199, hp: 130, from: 2014, to: 2021, tags: ["PSA_12PT"] },
      ] },
    ],
  },
  {
    name: "Renault",
    popular: true,
    models: [
      { name: "Clio IV", series: "Clio", from: 2012, to: 2019, chassis: "REN_B", engines: [
        { name: "1.5 dCi", code: "K9K", fuel: "DIESEL", cc: 1461, hp: 90, from: 2012, to: 2019, tags: ["REN_15DCI"] },
        { name: "0.9 TCe", code: "H4B", fuel: "PETROL", cc: 898, hp: 90, from: 2012, to: 2019, tags: ["REN_09TCE"] },
      ] },
      { name: "Symbol III", series: "Symbol", from: 2013, chassis: "REN_B0", engines: [
        { name: "1.5 dCi", code: "K9K", fuel: "DIESEL", cc: 1461, hp: 75, from: 2013, tags: ["REN_15DCI"] },
      ] },
      { name: "Mégane IV", series: "Mégane", from: 2016, chassis: "REN_CMF", engines: [
        { name: "1.5 dCi", code: "K9K", fuel: "DIESEL", cc: 1461, hp: 110, from: 2016, tags: ["REN_15DCI"] },
      ] },
    ],
  },
  {
    name: "Dacia",
    popular: true,
    models: [
      { name: "Logan II", series: "Logan", from: 2012, to: 2020, chassis: "REN_B0", engines: [
        { name: "1.5 dCi", code: "K9K", fuel: "DIESEL", cc: 1461, hp: 75, from: 2012, to: 2020, tags: ["REN_15DCI"] },
        { name: "1.0 SCe", code: "B4D", fuel: "PETROL", cc: 998, hp: 73, from: 2016, to: 2020, tags: ["REN_10SCE"] },
      ] },
      { name: "Sandero II", series: "Sandero", from: 2012, to: 2020, chassis: "REN_B0", engines: [
        { name: "1.5 dCi", code: "K9K", fuel: "DIESEL", cc: 1461, hp: 90, from: 2012, to: 2020, tags: ["REN_15DCI"] },
      ] },
    ],
  },
  {
    name: "Citroën",
    models: [
      { name: "C3 III", series: "C3", from: 2016, chassis: "PSA_PF1", engines: [
        { name: "1.2 PureTech", code: "HMR", fuel: "PETROL", cc: 1199, hp: 82, from: 2016, tags: ["PSA_12PT"] },
        { name: "1.6 BlueHDi", code: "BHW", fuel: "DIESEL", cc: 1560, hp: 100, from: 2016, tags: ["PSA_16HDI"] },
      ] },
      { name: "C-Elysée", series: "C-Elysée", from: 2012, chassis: "PSA_PF1", engines: [
        { name: "1.6 HDi", code: "9HP", fuel: "DIESEL", cc: 1560, hp: 92, from: 2012, tags: ["PSA_16HDI"] },
      ] },
    ],
  },
  {
    name: "Kia",
    popular: true,
    models: [
      { name: "Picanto III", series: "Picanto", from: 2017, chassis: "HK_A", engines: [
        { name: "1.0 MPI", code: "G3LA", fuel: "PETROL", cc: 998, hp: 67, from: 2017, tags: ["HK_10MPI"] },
      ] },
      { name: "Rio IV", series: "Rio", from: 2017, chassis: "HK_B", engines: [
        { name: "1.25 MPI", code: "G4LA", fuel: "PETROL", cc: 1248, hp: 84, from: 2017, tags: ["HK_125MPI"] },
        { name: "1.4 CRDi", code: "D4FC", fuel: "DIESEL", cc: 1396, hp: 90, from: 2017, tags: ["HK_14CRDI"] },
      ] },
    ],
  },
  {
    name: "Hyundai",
    popular: true,
    models: [
      { name: "i10 III", series: "i10", from: 2019, chassis: "HK_A", engines: [
        { name: "1.0 MPI", code: "G3LD", fuel: "PETROL", cc: 998, hp: 67, from: 2019, tags: ["HK_10MPI"] },
      ] },
      { name: "i20 II", series: "i20", from: 2014, to: 2020, chassis: "HK_B", engines: [
        { name: "1.25 MPI", code: "G4LA", fuel: "PETROL", cc: 1248, hp: 84, from: 2014, to: 2020, tags: ["HK_125MPI"] },
        { name: "1.4 CRDi", code: "D4FC", fuel: "DIESEL", cc: 1396, hp: 90, from: 2014, to: 2020, tags: ["HK_14CRDI"] },
      ] },
      { name: "Tucson III", series: "Tucson", from: 2015, to: 2020, chassis: "HK_SUV", engines: [
        { name: "2.0 CRDi", code: "D4HA", fuel: "DIESEL", cc: 1995, hp: 136, from: 2015, to: 2020, tags: ["HK_20CRDI"] },
      ] },
    ],
  },
  {
    name: "Toyota",
    popular: true,
    models: [
      { name: "Yaris III", series: "Yaris", from: 2011, to: 2020, chassis: "TOY_B", engines: [
        { name: "1.0 VVT-i", code: "1KR-FE", fuel: "PETROL", cc: 998, hp: 69, from: 2011, to: 2020, tags: ["TOY_10"] },
        { name: "1.4 D-4D", code: "1ND-TV", fuel: "DIESEL", cc: 1364, hp: 90, from: 2011, to: 2018, tags: ["TOY_14D4D"] },
      ] },
      { name: "Corolla E210", series: "Corolla", from: 2019, chassis: "TOY_C", engines: [
        { name: "1.8 Hybrid", code: "2ZR-FXE", fuel: "HYBRID", cc: 1798, hp: 122, from: 2019, tags: ["TOY_18HYB"] },
      ] },
      { name: "Hilux VIII", series: "Hilux", from: 2015, chassis: "TOY_PICKUP", engines: [
        { name: "2.4 D-4D", code: "2GD-FTV", fuel: "DIESEL", cc: 2393, hp: 150, from: 2015, tags: ["TOY_24D4D"] },
      ] },
    ],
  },
  {
    name: "BMW",
    popular: true,
    models: [
      { name: "Série 1 (F20)", series: "Série 1", from: 2011, to: 2019, chassis: "BMW_F20", engines: [
        { name: "116d 1.5", code: "B37", fuel: "DIESEL", cc: 1496, hp: 116, from: 2015, to: 2019, tags: ["BMW_B37"] },
        { name: "118i 1.5", code: "B38", fuel: "PETROL", cc: 1499, hp: 136, from: 2015, to: 2019, tags: ["BMW_B38"] },
      ] },
      { name: "Série 3 (F30)", series: "Série 3", from: 2012, to: 2019, chassis: "BMW_F30", engines: [
        { name: "320d 2.0", code: "B47", fuel: "DIESEL", cc: 1995, hp: 190, from: 2015, to: 2019, tags: ["BMW_B47"] },
        { name: "318i 1.5", code: "B38", fuel: "PETROL", cc: 1499, hp: 136, from: 2015, to: 2019, tags: ["BMW_B38"] },
      ] },
      { name: "Série 3 (G20)", series: "Série 3", from: 2019, chassis: "BMW_G20", engines: [
        { name: "320d 2.0", code: "B47", fuel: "DIESEL", cc: 1995, hp: 190, from: 2019, tags: ["BMW_B47"] },
      ] },
      { name: "Série 5 (G30)", series: "Série 5", from: 2017, chassis: "BMW_G30", engines: [
        { name: "520d 2.0", code: "B47", fuel: "DIESEL", cc: 1995, hp: 190, from: 2017, tags: ["BMW_B47"] },
      ] },
    ],
  },
  {
    name: "Mercedes-Benz",
    popular: true,
    models: [
      { name: "Classe C (W205)", series: "Classe C", from: 2014, to: 2021, chassis: "MB_W205", engines: [
        { name: "C 220 d 2.1", code: "OM651", fuel: "DIESEL", cc: 2143, hp: 170, from: 2014, to: 2018, tags: ["MB_OM651"] },
        { name: "C 200 2.0", code: "M274", fuel: "PETROL", cc: 1991, hp: 184, from: 2014, to: 2018, tags: ["MB_M274"] },
      ] },
      { name: "Classe A (W176)", series: "Classe A", from: 2012, to: 2018, chassis: "MB_W176", engines: [
        { name: "A 180 d 1.5", code: "OM607", fuel: "DIESEL", cc: 1461, hp: 109, from: 2012, to: 2018, tags: ["REN_15DCI"] },
      ] },
    ],
  },
  {
    name: "Fiat",
    models: [
      { name: "Tipo (356)", series: "Tipo", from: 2016, chassis: "FIAT_TIPO", engines: [
        { name: "1.3 Multijet", code: "199B1", fuel: "DIESEL", cc: 1248, hp: 95, from: 2016, tags: ["FIAT_13MJ"] },
        { name: "1.4 16V", code: "843A1", fuel: "PETROL", cc: 1368, hp: 95, from: 2016, tags: ["FIAT_14"] },
      ] },
    ],
  },
  {
    name: "Skoda",
    models: [
      { name: "Octavia III", series: "Octavia", from: 2013, to: 2020, chassis: "MQB_A", engines: [
        { name: "1.6 TDI", code: "CLHA", fuel: "DIESEL", cc: 1598, hp: 110, from: 2013, to: 2020, tags: ["VAG_16TDI"] },
        { name: "2.0 TDI", code: "CRMB", fuel: "DIESEL", cc: 1968, hp: 150, from: 2013, to: 2020, tags: ["VAG_20TDI"] },
      ] },
    ],
  },
  {
    name: "Seat",
    models: [
      { name: "Ibiza IV (6J)", series: "Ibiza", from: 2008, to: 2017, chassis: "PQ25", engines: [
        { name: "1.2 TSI", code: "CBZB", fuel: "PETROL", cc: 1197, hp: 105, from: 2010, to: 2017, tags: ["VAG_12TSI"] },
        { name: "1.6 TDI", code: "CAYC", fuel: "DIESEL", cc: 1598, hp: 105, from: 2009, to: 2015, tags: ["VAG_16TDI"] },
      ] },
    ],
  },
  {
    name: "Audi",
    models: [
      { name: "A3 (8V)", series: "A3", from: 2012, to: 2020, chassis: "MQB_A", engines: [
        { name: "2.0 TDI", code: "CRBC", fuel: "DIESEL", cc: 1968, hp: 150, from: 2012, to: 2020, tags: ["VAG_20TDI"] },
        { name: "1.4 TFSI", code: "CZCA", fuel: "PETROL", cc: 1395, hp: 125, from: 2014, to: 2020, tags: ["VAG_14TSI"] },
      ] },
    ],
  },
  {
    name: "Nissan",
    models: [
      { name: "Qashqai II (J11)", series: "Qashqai", from: 2013, to: 2021, chassis: "NIS_CMF", engines: [
        { name: "1.5 dCi", code: "K9K", fuel: "DIESEL", cc: 1461, hp: 110, from: 2013, to: 2018, tags: ["REN_15DCI"] },
      ] },
    ],
  },
  {
    name: "Ford",
    models: [
      { name: "Fiesta VII", series: "Fiesta", from: 2008, to: 2017, chassis: "FORD_B", engines: [
        { name: "1.25", code: "SNJA", fuel: "PETROL", cc: 1242, hp: 82, from: 2008, to: 2017, tags: ["FORD_125"] },
        { name: "1.5 TDCi", code: "XVJB", fuel: "DIESEL", cc: 1499, hp: 75, from: 2012, to: 2017, tags: ["FORD_15TDCI"] },
      ] },
    ],
  },
];

type L = { fr: string; en: string; ar: string };
export type DemoCategory = { slug: string; icon: string; name: L; children: { slug: string; name: L }[] };

const c = (slug: string, fr: string, en: string, ar: string) => ({ slug, name: { fr, en, ar } });

export const DEMO_CATEGORIES: DemoCategory[] = [
  { slug: "moteur", icon: "engine", name: { fr: "Moteur et composants", en: "Engine & components", ar: "المحرّك ومكوّناته" }, children: [
    c("moteur-complet", "Moteur complet", "Complete engine", "محرّك كامل"),
    c("culasse", "Culasse", "Cylinder head", "رأس المحرّك"),
    c("pistons", "Pistons", "Pistons", "المكابس"),
    c("vilebrequin", "Vilebrequin", "Crankshaft", "عمود المرفق"),
    c("distribution", "Courroie / chaîne de distribution", "Timing belt / chain", "سير / سلسلة التوقيت"),
    c("pompe-a-huile", "Pompe à huile", "Oil pump", "مضخة الزيت"),
    c("turbo", "Turbocompresseur", "Turbocharger", "الشاحن التوربيني"),
    c("supports-moteur", "Supports moteur", "Engine mounts", "حوامل المحرّك"),
    c("joints-moteur", "Joints", "Gaskets", "الحشوات"),
  ] },
  { slug: "freinage", icon: "brakes", name: { fr: "Système de freinage", en: "Braking system", ar: "نظام الفرامل" }, children: [
    c("plaquettes-frein", "Plaquettes de frein", "Brake pads", "وسادات الفرامل"),
    c("disques-frein", "Disques de frein", "Brake discs", "أقراص الفرامل"),
    c("etriers", "Étriers de frein", "Brake calipers", "ملاقط الفرامل"),
    c("tambours-machoires", "Tambours et mâchoires", "Drums & shoes", "الطبول والفكوك"),
    c("flexibles-frein", "Flexibles de frein", "Brake hoses", "خراطيم الفرامل"),
    c("liquide-frein", "Liquide de frein", "Brake fluid", "سائل الفرامل"),
    c("temoins-usure", "Témoins d'usure", "Wear sensors", "حسّاسات التآكل"),
  ] },
  { slug: "suspension-direction", icon: "suspension", name: { fr: "Suspension et direction", en: "Suspension & steering", ar: "التعليق والتوجيه" }, children: [
    c("amortisseurs", "Amortisseurs", "Shock absorbers", "ممتصّات الصدمات"),
    c("ressorts", "Ressorts", "Springs", "النوابض"),
    c("bras-suspension", "Bras de suspension", "Control arms", "أذرع التعليق"),
    c("rotules", "Rotules", "Ball joints", "الوصلات الكروية"),
    c("biellettes", "Biellettes", "Stabiliser links", "قضبان التوازن"),
    c("cremaillere", "Crémaillère de direction", "Steering rack", "علبة التوجيه"),
    c("roulements-roue", "Roulements de roue", "Wheel bearings", "رولمانات العجلات"),
  ] },
  { slug: "transmission", icon: "transmission", name: { fr: "Transmission", en: "Transmission", ar: "ناقل الحركة" }, children: [
    c("cardans", "Cardans", "Drive shafts", "أعمدة الدوران"),
    c("soufflets", "Soufflets de cardan", "CV boots", "أغطية المفاصل"),
    c("boite-vitesses", "Boîte de vitesses", "Gearbox", "علبة السرعات"),
    c("huile-boite", "Huile de boîte", "Gearbox oil", "زيت علبة السرعات"),
  ] },
  { slug: "electricite", icon: "electrical", name: { fr: "Système électrique", en: "Electrical system", ar: "النظام الكهربائي" }, children: [
    c("batteries", "Batteries", "Batteries", "البطاريات"),
    c("alternateurs", "Alternateurs", "Alternators", "المولّدات"),
    c("demarreurs", "Démarreurs", "Starters", "المحرّكات الابتدائية"),
    c("bougies-allumage", "Bougies d'allumage", "Spark plugs", "شمعات الإشعال"),
    c("bougies-prechauffage", "Bougies de préchauffage", "Glow plugs", "شمعات التسخين"),
    c("bobines", "Bobines d'allumage", "Ignition coils", "ملفّات الإشعال"),
    c("capteurs", "Capteurs", "Sensors", "الحسّاسات"),
    c("ampoules", "Ampoules", "Bulbs", "المصابيح"),
  ] },
  { slug: "refroidissement", icon: "cooling", name: { fr: "Refroidissement", en: "Cooling system", ar: "نظام التبريد" }, children: [
    c("radiateurs", "Radiateurs", "Radiators", "المبرّدات"),
    c("pompe-eau", "Pompes à eau", "Water pumps", "مضخات الماء"),
    c("thermostats", "Thermostats", "Thermostats", "منظّمات الحرارة"),
    c("durites", "Durites", "Hoses", "الخراطيم"),
    c("liquide-refroidissement", "Liquide de refroidissement", "Coolant", "سائل التبريد"),
  ] },
  { slug: "echappement", icon: "exhaust", name: { fr: "Échappement", en: "Exhaust system", ar: "نظام العادم" }, children: [
    c("catalyseurs", "Catalyseurs", "Catalytic converters", "المحوّلات الحفّازة"),
    c("fap", "Filtres à particules", "Particulate filters", "مصافي الجسيمات"),
    c("silencieux", "Silencieux", "Silencers", "كواتم الصوت"),
    c("sondes-lambda", "Sondes lambda", "Lambda sensors", "حسّاسات لامدا"),
    c("vanne-egr", "Vannes EGR", "EGR valves", "صمّامات EGR"),
  ] },
  { slug: "carrosserie", icon: "body", name: { fr: "Carrosserie et extérieur", en: "Bodywork & exterior", ar: "الهيكل والخارج" }, children: [
    c("retroviseurs", "Rétroviseurs", "Mirrors", "المرايا"),
    c("pare-chocs", "Pare-chocs", "Bumpers", "الصدّامات"),
    c("phares", "Phares", "Headlights", "المصابيح الأمامية"),
    c("feux-arriere", "Feux arrière", "Tail lights", "المصابيح الخلفية"),
    c("essuie-glaces", "Essuie-glaces", "Wipers", "مسّاحات الزجاج"),
  ] },
  { slug: "interieur-accessoires", icon: "interior", name: { fr: "Intérieur et accessoires", en: "Interior & accessories", ar: "الداخل والإكسسوارات" }, children: [
    c("tapis", "Tapis de sol", "Floor mats", "دواسات الأرضية"),
    c("leve-vitres", "Lève-vitres", "Window regulators", "رافعات الزجاج"),
    c("accessoires", "Accessoires", "Accessories", "إكسسوارات"),
  ] },
  { slug: "filtres-entretien", icon: "filters", name: { fr: "Filtres et entretien", en: "Filters & maintenance", ar: "المصافي والصيانة" }, children: [
    c("filtre-huile", "Filtres à huile", "Oil filters", "مصافي الزيت"),
    c("filtre-air", "Filtres à air", "Air filters", "مصافي الهواء"),
    c("filtre-habitacle", "Filtres d'habitacle", "Cabin filters", "مصافي المقصورة"),
    c("filtre-carburant", "Filtres à carburant", "Fuel filters", "مصافي الوقود"),
    c("huile-moteur", "Huile moteur", "Engine oil", "زيت المحرّك"),
    c("courroie-accessoires", "Courroies d'accessoires", "Auxiliary belts", "سيور الملحقات"),
  ] },
  { slug: "alimentation", icon: "fuel", name: { fr: "Alimentation carburant", en: "Fuel system", ar: "نظام الوقود" }, children: [
    c("pompe-carburant", "Pompes à carburant", "Fuel pumps", "مضخات الوقود"),
    c("injecteurs", "Injecteurs", "Injectors", "الحاقنات"),
    c("debitmetre", "Débitmètres d'air", "Air flow meters", "مقاييس تدفّق الهواء"),
  ] },
  { slug: "embrayage", icon: "clutch", name: { fr: "Embrayage", en: "Clutch", ar: "القابض" }, children: [
    c("kit-embrayage", "Kits d'embrayage", "Clutch kits", "أطقم القابض"),
    c("volant-moteur", "Volants moteur", "Flywheels", "الحدّافات"),
    c("emetteur-recepteur", "Émetteurs / récepteurs", "Master / slave cylinders", "الأسطوانات الرئيسية / الفرعية"),
  ] },
  { slug: "roues-pneus", icon: "wheels", name: { fr: "Roues et pneus", en: "Wheels & tyres", ar: "العجلات والإطارات" }, children: [
    c("pneus", "Pneus", "Tyres", "الإطارات"),
    c("jantes", "Jantes", "Rims", "الجنوط"),
    c("capteurs-pression", "Capteurs de pression", "TPMS sensors", "حسّاسات الضغط"),
  ] },
];

export const DEMO_PART_BRANDS = [
  "Bosch", "Valeo", "Brembo", "TRW", "ATE", "Sachs", "LuK", "Mann-Filter", "Mahle", "Gates", "NGK", "SKF",
  "Monroe", "Febi Bilstein", "Denso", "Continental", "Varta", "Michelin", "Hella", "Total", "Castrol", "Lemförder", "Dayco", "Purflux",
];

export type DemoProduct = {
  key: string;
  cat: string;
  brand: string;
  mpn: string;
  oem: string[];
  ean?: string;
  name: L;
  cost: number; // reference purchase price (TND)
  specs?: [string, string][];
  tags: string[]; // compatibility tags (engine codes / chassis); [] = universal, no vehicle fitment
  featured?: boolean;
  condition?: "NEW" | "USED" | "REFURBISHED";
};

const n = (fr: string, en: string, ar: string): L => ({ fr, en, ar });

export const DEMO_PRODUCTS: DemoProduct[] = [
  // Filters & maintenance
  { key: "oilf-vag", cat: "filtre-huile", brand: "Mann-Filter", mpn: "HU 7020 z", oem: ["03N 115 562"], name: n("Filtre à huile", "Oil filter", "مصفاة الزيت"), cost: 22, specs: [["Type", "Cartouche"], ["Hauteur", "141 mm"], ["Diamètre", "65 mm"]], tags: ["VAG_16TDI", "VAG_20TDI"], featured: true },
  { key: "oilf-psa", cat: "filtre-huile", brand: "Purflux", mpn: "L 358 AY", oem: ["1109 AY"], name: n("Filtre à huile", "Oil filter", "مصفاة الزيت"), cost: 14.5, specs: [["Type", "Cartouche"], ["Hauteur", "83 mm"]], tags: ["PSA_16HDI"] },
  { key: "oilf-ren", cat: "filtre-huile", brand: "Bosch", mpn: "F 026 407 209", oem: ["15 20 800 Q0AA"], name: n("Filtre à huile", "Oil filter", "مصفاة الزيت"), cost: 16, specs: [["Type", "Vissé"], ["Filetage", "M20x1.5"]], tags: ["REN_15DCI", "REN_10SCE"] },
  { key: "oilf-hk", cat: "filtre-huile", brand: "Mahle", mpn: "OC 500", oem: ["26300-35505"], name: n("Filtre à huile", "Oil filter", "مصفاة الزيت"), cost: 12, specs: [["Type", "Vissé"], ["Hauteur", "65 mm"]], tags: ["HK_10MPI", "HK_125MPI", "HK_14CRDI"] },
  { key: "oilf-bmw", cat: "filtre-huile", brand: "Mann-Filter", mpn: "HU 6004 x", oem: ["11 42 8 575 211"], name: n("Filtre à huile", "Oil filter", "مصفاة الزيت"), cost: 28, specs: [["Type", "Cartouche"]], tags: ["BMW_B37", "BMW_B38", "BMW_B47"] },
  { key: "airf-vag", cat: "filtre-air", brand: "Mann-Filter", mpn: "C 27 009", oem: ["5Q0 129 620 B"], name: n("Filtre à air", "Air filter", "مصفاة الهواء"), cost: 31, specs: [["Longueur", "268 mm"], ["Largeur", "239 mm"]], tags: ["VAG_16TDI", "VAG_20TDI", "VAG_14TSI"] },
  { key: "airf-psa", cat: "filtre-air", brand: "Purflux", mpn: "A 1290", oem: ["1444 TT"], name: n("Filtre à air", "Air filter", "مصفاة الهواء"), cost: 19, tags: ["PSA_16HDI", "PSA_12PT"] },
  { key: "airf-ren", cat: "filtre-air", brand: "Bosch", mpn: "F 026 400 287", oem: ["16 54 600 15R"], name: n("Filtre à air", "Air filter", "مصفاة الهواء"), cost: 21, tags: ["REN_15DCI"] },
  { key: "cabin-vag", cat: "filtre-habitacle", brand: "Bosch", mpn: "1 987 432 397", oem: ["5Q0 819 653"], name: n("Filtre d'habitacle à charbon actif", "Activated carbon cabin filter", "مصفاة مقصورة بالكربون النشط"), cost: 27, specs: [["Type", "Charbon actif"]], tags: ["MQB_A", "MQB_B"] },
  { key: "cabin-psa", cat: "filtre-habitacle", brand: "Valeo", mpn: "715 645", oem: ["6447 XG"], name: n("Filtre d'habitacle", "Cabin filter", "مصفاة المقصورة"), cost: 15, tags: ["PSA_PF1"] },
  { key: "fuelf-vag", cat: "filtre-carburant", brand: "Mann-Filter", mpn: "WK 820/17", oem: ["5Q0 127 177"], name: n("Filtre à gazole", "Diesel fuel filter", "مصفاة المازوت"), cost: 48, tags: ["VAG_16TDI", "VAG_20TDI"] },
  { key: "fuelf-ren", cat: "filtre-carburant", brand: "Purflux", mpn: "C 816", oem: ["16 40 000 75R"], name: n("Filtre à gazole", "Diesel fuel filter", "مصفاة المازوت"), cost: 33, tags: ["REN_15DCI"] },
  { key: "oil-5w30", cat: "huile-moteur", brand: "Total", mpn: "QUARTZ-INEO-ECS-5W30-5L", oem: [], ean: "3425901027706", name: n("Huile moteur Quartz Ineo ECS 5W-30 — 5 L", "Quartz Ineo ECS 5W-30 engine oil — 5 L", "زيت محرّك كوارتز 5W-30 — 5 لتر"), cost: 95, specs: [["Viscosité", "5W-30"], ["Volume", "5 L"], ["Norme", "PSA B71 2290"]], tags: [], featured: true },
  { key: "oil-5w40", cat: "huile-moteur", brand: "Castrol", mpn: "EDGE-5W40-4L", oem: [], ean: "4008177071799", name: n("Huile moteur Edge 5W-40 — 4 L", "Edge 5W-40 engine oil — 4 L", "زيت محرّك إيدج 5W-40 — 4 لتر"), cost: 112, specs: [["Viscosité", "5W-40"], ["Volume", "4 L"], ["Norme", "VW 502.00 / 505.00"]], tags: [] },
  { key: "belt-ren", cat: "courroie-accessoires", brand: "Gates", mpn: "6PK1035", oem: ["11 72 0 99 66R"], name: n("Courroie d'accessoires 6PK1035", "Auxiliary belt 6PK1035", "سير الملحقات 6PK1035"), cost: 26, specs: [["Nervures", "6"], ["Longueur", "1035 mm"]], tags: ["REN_15DCI"] },

  // Engine
  { key: "timing-vag", cat: "distribution", brand: "Gates", mpn: "KP15656XS-1", oem: ["04L 198 119 A"], name: n("Kit de distribution avec pompe à eau", "Timing belt kit with water pump", "طقم التوقيت مع مضخة الماء"), cost: 410, specs: [["Contenu", "Courroie, galets, pompe à eau"], ["Dents", "163"]], tags: ["VAG_16TDI", "VAG_20TDI"], featured: true },
  { key: "timing-ren", cat: "distribution", brand: "SKF", mpn: "VKMC 06134", oem: ["11 92 4 72 51R"], name: n("Kit de distribution avec pompe à eau", "Timing belt kit with water pump", "طقم التوقيت مع مضخة الماء"), cost: 295, specs: [["Contenu", "Courroie, galets, pompe à eau"]], tags: ["REN_15DCI"], featured: true },
  { key: "timing-psa", cat: "distribution", brand: "Dayco", mpn: "KTBWP8840", oem: ["1609525280"], name: n("Kit de distribution avec pompe à eau", "Timing belt kit with water pump", "طقم التوقيت مع مضخة الماء"), cost: 330, tags: ["PSA_16HDI"] },
  { key: "chain-bmw", cat: "distribution", brand: "Febi Bilstein", mpn: "49522", oem: ["11 31 8 586 615"], name: n("Kit chaîne de distribution", "Timing chain kit", "طقم سلسلة التوقيت"), cost: 690, tags: ["BMW_B47", "BMW_B37"] },
  { key: "turbo-vag", cat: "turbo", brand: "Mahle", mpn: "030 TC 17808 000", oem: ["04L 253 016 H"], name: n("Turbocompresseur (échange standard)", "Turbocharger (exchange)", "شاحن توربيني (تبديل)"), cost: 1850, condition: "REFURBISHED", specs: [["Type", "Géométrie variable"], ["Échange standard", "Oui — consigne"]], tags: ["VAG_20TDI"] },
  { key: "mount-psa", cat: "supports-moteur", brand: "Febi Bilstein", mpn: "29597", oem: ["1844 81"], name: n("Support moteur droit", "Right engine mount", "حامل المحرّك الأيمن"), cost: 88, tags: ["PSA_PF1"] },
  { key: "gasket-ren", cat: "joints-moteur", brand: "Valeo", mpn: "VJ-K9K-HG", oem: ["11 04 4 00 Q0H"], name: n("Joint de culasse", "Cylinder head gasket", "حشوة رأس المحرّك"), cost: 74, tags: ["REN_15DCI"] },
  { key: "oilpump-vag", cat: "pompe-a-huile", brand: "Mahle", mpn: "OP-EA288", oem: ["04L 115 105"], name: n("Pompe à huile", "Oil pump", "مضخة الزيت"), cost: 520, tags: ["VAG_20TDI"] },

  // Braking
  { key: "pads-mqb", cat: "plaquettes-frein", brand: "Bosch", mpn: "0 986 494 660", oem: ["5Q0 698 151 B"], name: n("Jeu de plaquettes de frein avant", "Front brake pad set", "طقم وسادات الفرامل الأمامية"), cost: 92, specs: [["Essieu", "Avant"], ["Épaisseur", "20 mm"], ["Témoin d'usure", "Non"]], tags: ["MQB_A"], featured: true },
  { key: "pads-pq25", cat: "plaquettes-frein", brand: "TRW", mpn: "GDB1550", oem: ["6R0 698 151 A"], name: n("Jeu de plaquettes de frein avant", "Front brake pad set", "طقم وسادات الفرامل الأمامية"), cost: 74, specs: [["Essieu", "Avant"], ["Épaisseur", "19.6 mm"]], tags: ["PQ25"] },
  { key: "pads-pf1", cat: "plaquettes-frein", brand: "Brembo", mpn: "P 61 101", oem: ["4254 C7"], name: n("Jeu de plaquettes de frein avant", "Front brake pad set", "طقم وسادات الفرامل الأمامية"), cost: 68, specs: [["Essieu", "Avant"]], tags: ["PSA_PF1"] },
  { key: "pads-renb", cat: "plaquettes-frein", brand: "ATE", mpn: "13.0460-2788.2", oem: ["41 06 0 77 66R"], name: n("Jeu de plaquettes de frein avant", "Front brake pad set", "طقم وسادات الفرامل الأمامية"), cost: 61, tags: ["REN_B", "REN_B0"], featured: true },
  { key: "pads-f30", cat: "plaquettes-frein", brand: "Brembo", mpn: "P 06 075", oem: ["34 11 6 860 016"], name: n("Jeu de plaquettes de frein avant", "Front brake pad set", "طقم وسادات الفرامل الأمامية"), cost: 145, specs: [["Essieu", "Avant"], ["Témoin d'usure", "À commander séparément"]], tags: ["BMW_F30", "BMW_F20"] },
  { key: "pads-hkb", cat: "plaquettes-frein", brand: "Valeo", mpn: "301 902", oem: ["58101-H8A00"], name: n("Jeu de plaquettes de frein avant", "Front brake pad set", "طقم وسادات الفرامل الأمامية"), cost: 58, tags: ["HK_B"] },
  { key: "disc-mqb", cat: "disques-frein", brand: "Brembo", mpn: "09.C547.11", oem: ["5Q0 615 301 F"], name: n("Disque de frein avant ventilé 288 mm", "Front vented brake disc 288 mm", "قرص فرامل أمامي مهوّى 288 مم"), cost: 118, specs: [["Diamètre", "288 mm"], ["Épaisseur", "25 mm"], ["Type", "Ventilé"]], tags: ["MQB_A"] },
  { key: "disc-pf1", cat: "disques-frein", brand: "TRW", mpn: "DF6266", oem: ["4249 L8"], name: n("Disque de frein avant ventilé 266 mm", "Front vented brake disc 266 mm", "قرص فرامل أمامي مهوّى 266 مم"), cost: 84, specs: [["Diamètre", "266 mm"], ["Épaisseur", "22 mm"]], tags: ["PSA_PF1"] },
  { key: "disc-renb", cat: "disques-frein", brand: "Bosch", mpn: "0 986 479 S94", oem: ["40 20 6 00 09R"], name: n("Disque de frein avant ventilé 259 mm", "Front vented brake disc 259 mm", "قرص فرامل أمامي مهوّى 259 مم"), cost: 72, specs: [["Diamètre", "259 mm"]], tags: ["REN_B", "REN_B0"] },
  { key: "drum-renb0", cat: "tambours-machoires", brand: "TRW", mpn: "GS8791", oem: ["44 06 0 00 QAX"], name: n("Jeu de mâchoires de frein arrière", "Rear brake shoe set", "طقم فكوك الفرامل الخلفية"), cost: 56, tags: ["REN_B0"] },
  { key: "fluid-dot4", cat: "liquide-frein", brand: "ATE", mpn: "03.9901-6402.2", oem: [], ean: "4006633171020", name: n("Liquide de frein DOT 4 — 1 L", "DOT 4 brake fluid — 1 L", "سائل فرامل DOT 4 — 1 لتر"), cost: 24, specs: [["Norme", "DOT 4"], ["Volume", "1 L"]], tags: [] },
  { key: "caliper-pf1", cat: "etriers", brand: "TRW", mpn: "BHN1077E", oem: ["4400 R6"], name: n("Étrier de frein avant gauche", "Front left brake caliper", "ملقط فرامل أمامي أيسر"), cost: 215, condition: "REFURBISHED", tags: ["PSA_PF1"] },

  // Suspension & steering
  { key: "shock-mqb", cat: "amortisseurs", brand: "Sachs", mpn: "315 513", oem: ["5Q0 413 031 FB"], name: n("Amortisseur avant", "Front shock absorber", "ممتصّ صدمات أمامي"), cost: 230, specs: [["Essieu", "Avant"], ["Type", "Gaz"]], tags: ["MQB_A"], featured: true },
  { key: "shock-renb0", cat: "amortisseurs", brand: "Monroe", mpn: "G8253", oem: ["54 30 2 00 03R"], name: n("Amortisseur avant", "Front shock absorber", "ممتصّ صدمات أمامي"), cost: 145, tags: ["REN_B0"] },
  { key: "shock-pf1", cat: "amortisseurs", brand: "Monroe", mpn: "G16749", oem: ["5208 P6"], name: n("Amortisseur arrière", "Rear shock absorber", "ممتصّ صدمات خلفي"), cost: 118, specs: [["Essieu", "Arrière"]], tags: ["PSA_PF1"] },
  { key: "arm-pq25", cat: "bras-suspension", brand: "Lemförder", mpn: "37230 01", oem: ["6R0 407 151 F"], name: n("Bras de suspension avant gauche", "Front left control arm", "ذراع تعليق أمامي أيسر"), cost: 165, tags: ["PQ25"] },
  { key: "link-mqb", cat: "biellettes", brand: "Febi Bilstein", mpn: "37450", oem: ["5Q0 411 315 A"], name: n("Biellette de barre stabilisatrice", "Stabiliser link", "قضيب ربط مثبّت التوازن"), cost: 39, tags: ["MQB_A"] },
  { key: "bearing-renb", cat: "roulements-roue", brand: "SKF", mpn: "VKBA 3637", oem: ["77 01 2 05 812"], name: n("Kit roulement de roue avant", "Front wheel bearing kit", "طقم رولمان العجلة الأمامية"), cost: 96, tags: ["REN_B", "REN_B0"] },
  { key: "balljoint-hk", cat: "rotules", brand: "Lemförder", mpn: "38719 01", oem: ["54530-1R000"], name: n("Rotule de suspension", "Suspension ball joint", "وصلة تعليق كروية"), cost: 45, tags: ["HK_B"] },

  // Clutch
  { key: "clutch-ren", cat: "kit-embrayage", brand: "Valeo", mpn: "828 497", oem: ["30 20 5 00 QAJ"], name: n("Kit d'embrayage 3 pièces", "3-piece clutch kit", "طقم قابض 3 قطع"), cost: 380, specs: [["Diamètre", "200 mm"], ["Contenu", "Mécanisme, disque, butée"]], tags: ["REN_15DCI"], featured: true },
  { key: "clutch-vag", cat: "kit-embrayage", brand: "LuK", mpn: "623 3374 33", oem: ["0A5 141 015 G"], name: n("Kit d'embrayage avec butée hydraulique", "Clutch kit with hydraulic bearing", "طقم قابض مع محمل هيدروليكي"), cost: 690, tags: ["VAG_16TDI", "VAG_20TDI"] },
  { key: "clutch-psa", cat: "kit-embrayage", brand: "Sachs", mpn: "3000 950 024", oem: ["2052 R1"], name: n("Kit d'embrayage", "Clutch kit", "طقم قابض"), cost: 355, tags: ["PSA_16HDI"] },
  { key: "dmf-vag", cat: "volant-moteur", brand: "LuK", mpn: "415 0533 09", oem: ["03L 105 266 DJ"], name: n("Volant moteur bimasse", "Dual-mass flywheel", "حدّافة ثنائية الكتلة"), cost: 1120, tags: ["VAG_20TDI"] },

  // Electrical
  { key: "batt-60", cat: "batteries", brand: "Varta", mpn: "560 409 054", oem: [], ean: "4016987119495", name: n("Batterie Blue Dynamic 60 Ah 540 A", "Blue Dynamic battery 60 Ah 540 A", "بطارية 60 أمبير 540 أمبير"), cost: 245, specs: [["Capacité", "60 Ah"], ["Courant de démarrage", "540 A"], ["Borne +", "Droite"]], tags: [], featured: true },
  { key: "batt-74", cat: "batteries", brand: "Bosch", mpn: "0 092 S40 080", oem: [], ean: "4047023479429", name: n("Batterie S4 74 Ah 680 A", "S4 battery 74 Ah 680 A", "بطارية 74 أمبير 680 أمبير"), cost: 310, specs: [["Capacité", "74 Ah"], ["Courant de démarrage", "680 A"]], tags: [] },
  { key: "alt-ren", cat: "alternateurs", brand: "Valeo", mpn: "439 707", oem: ["23 10 0 00 Q0R"], name: n("Alternateur 110 A", "Alternator 110 A", "مولّد 110 أمبير"), cost: 640, condition: "REFURBISHED", tags: ["REN_15DCI"] },
  { key: "starter-psa", cat: "demarreurs", brand: "Bosch", mpn: "0 986 022 650", oem: ["5802 AB"], name: n("Démarreur", "Starter motor", "المحرّك الابتدائي"), cost: 520, tags: ["PSA_16HDI"] },
  { key: "plug-ngk", cat: "bougies-allumage", brand: "NGK", mpn: "LKR7DI-12", oem: ["1610 CK"], name: n("Bougie d'allumage iridium", "Iridium spark plug", "شمعة إشعال إيريديوم"), cost: 29, specs: [["Type", "Iridium"]], tags: ["PSA_12PT"] },
  { key: "plug-bosch", cat: "bougies-allumage", brand: "Bosch", mpn: "0 242 135 524", oem: ["101 905 601 F"], name: n("Bougie d'allumage", "Spark plug", "شمعة إشعال"), cost: 23, tags: ["VAG_14TSI", "VAG_12TSI"] },
  { key: "glow-ren", cat: "bougies-prechauffage", brand: "NGK", mpn: "Y-1002AS", oem: ["11 06 5 08 12R"], name: n("Bougie de préchauffage", "Glow plug", "شمعة تسخين"), cost: 34, tags: ["REN_15DCI"] },
  { key: "coil-psa", cat: "bobines", brand: "Bosch", mpn: "0 221 504 470", oem: ["5970 80"], name: n("Bobine d'allumage", "Ignition coil", "ملف إشعال"), cost: 98, tags: ["PSA_16VTI"] },
  { key: "bulb-h7", cat: "ampoules", brand: "Hella", mpn: "8GH 007 157-121", oem: [], name: n("Ampoule H7 12 V 55 W", "H7 bulb 12 V 55 W", "مصباح H7 12 فولت 55 واط"), cost: 9, tags: [] },

  // Cooling
  { key: "rad-ren", cat: "radiateurs", brand: "Valeo", mpn: "735 162", oem: ["21 41 0 92 00R"], name: n("Radiateur de refroidissement", "Engine radiator", "مبرّد المحرّك"), cost: 285, tags: ["REN_B0"] },
  { key: "wp-psa", cat: "pompe-eau", brand: "SKF", mpn: "VKPC 83420", oem: ["1201 K4"], name: n("Pompe à eau", "Water pump", "مضخة الماء"), cost: 112, tags: ["PSA_12PT"] },
  { key: "thermo-vag", cat: "thermostats", brand: "Mahle", mpn: "TM 26 105", oem: ["04L 121 111 H"], name: n("Boîtier thermostat", "Thermostat housing", "علبة منظّم الحرارة"), cost: 168, tags: ["VAG_16TDI", "VAG_20TDI"] },
  { key: "coolant", cat: "liquide-refroidissement", brand: "Total", mpn: "GLACELF-AUTO-SUPRA-2L", oem: [], name: n("Liquide de refroidissement −37 °C — 2 L", "Coolant −37 °C — 2 L", "سائل تبريد −37 درجة — 2 لتر"), cost: 21, tags: [] },

  // Exhaust / fuel
  { key: "egr-ren", cat: "vanne-egr", brand: "Valeo", mpn: "700 410", oem: ["14 71 0 00 Q0E"], name: n("Vanne EGR", "EGR valve", "صمّام EGR"), cost: 310, tags: ["REN_15DCI"] },
  { key: "lambda-psa", cat: "sondes-lambda", brand: "Bosch", mpn: "0 258 006 185", oem: ["1618 HQ"], name: n("Sonde lambda", "Lambda sensor", "حسّاس لامدا"), cost: 165, tags: ["PSA_12PT", "PSA_16VTI"] },
  { key: "inj-ren", cat: "injecteurs", brand: "Continental", mpn: "A2C59513554", oem: ["16 60 0 00 Q0D"], name: n("Injecteur diesel (échange standard)", "Diesel injector (exchange)", "حاقن ديزل (تبديل)"), cost: 480, condition: "REFURBISHED", tags: ["REN_15DCI"] },
  { key: "maf-vag", cat: "debitmetre", brand: "Bosch", mpn: "0 281 006 147", oem: ["04L 906 461 B"], name: n("Débitmètre d'air massique", "Mass air flow sensor", "مقياس تدفّق الهواء"), cost: 260, tags: ["VAG_16TDI", "VAG_20TDI"] },

  // Body / interior / wheels
  { key: "wiper-600", cat: "essuie-glaces", brand: "Bosch", mpn: "3 397 007 297", oem: [], name: n("Balais d'essuie-glace Aerotwin 600/475 mm", "Aerotwin wiper blades 600/475 mm", "مسّاحات زجاج 600/475 مم"), cost: 48, tags: ["MQB_A", "PSA_PF1"] },
  { key: "mirror-renb0", cat: "retroviseurs", brand: "Hella", mpn: "RV-LOG2-L", oem: ["96 30 2 07 81R"], name: n("Rétroviseur extérieur gauche électrique", "Left electric door mirror", "مرآة جانبية يسرى كهربائية"), cost: 135, tags: ["REN_B0"] },
  { key: "headlight-pf1", cat: "phares", brand: "Valeo", mpn: "045 006", oem: ["9802 2215 80"], name: n("Phare avant droit H7", "Right headlight H7", "مصباح أمامي أيمن H7"), cost: 390, tags: ["PSA_PF1"] },
  { key: "mats-uni", cat: "tapis", brand: "Febi Bilstein", mpn: "MAT-UNI-4", oem: [], name: n("Tapis de sol caoutchouc universels (4 pièces)", "Universal rubber floor mats (4 pcs)", "دواسات أرضية مطاطية (4 قطع)"), cost: 38, tags: [] },
  { key: "tyre-205", cat: "pneus", brand: "Michelin", mpn: "PRIMACY4-2055516V", oem: [], ean: "3528704472318", name: n("Pneu Primacy 4 205/55 R16 91V", "Primacy 4 tyre 205/55 R16 91V", "إطار 205/55 R16"), cost: 265, specs: [["Dimension", "205/55 R16"], ["Indice", "91V"], ["Saison", "Été"]], tags: [], featured: true },
  { key: "tyre-185", cat: "pneus", brand: "Continental", mpn: "ECO6-1856515H", oem: [], ean: "4019238791407", name: n("Pneu EcoContact 6 185/65 R15 88H", "EcoContact 6 tyre 185/65 R15 88H", "إطار 185/65 R15"), cost: 198, specs: [["Dimension", "185/65 R15"], ["Indice", "88H"]], tags: [] },
  { key: "cv-psa", cat: "cardans", brand: "Febi Bilstein", mpn: "182 345", oem: ["3273 NQ"], name: n("Cardan avant droit", "Front right drive shaft", "عمود دوران أمامي أيمن"), cost: 345, tags: ["PSA_16HDI"] },
  { key: "boot-uni", cat: "soufflets", brand: "Febi Bilstein", mpn: "36451", oem: [], name: n("Kit soufflet de cardan côté roue", "Outer CV boot kit", "طقم غطاء مفصل خارجي"), cost: 31, tags: [] },
  { key: "atf-gear", cat: "huile-boite", brand: "Castrol", mpn: "TRANSMAX-75W80-1L", oem: [], name: n("Huile de boîte manuelle 75W-80 — 1 L", "Manual gearbox oil 75W-80 — 1 L", "زيت علبة سرعات 75W-80 — 1 لتر"), cost: 29, tags: [] },
  { key: "used-gearbox", cat: "boite-vitesses", brand: "Valeo", mpn: "BV-JR5-OCC", oem: ["32 01 0 07 69R"], name: n("Boîte de vitesses manuelle JR5 (occasion contrôlée)", "Manual gearbox JR5 (checked used)", "علبة سرعات يدوية JR5 (مستعملة مفحوصة)"), cost: 950, condition: "USED", tags: ["REN_15DCI"] },
];

/**
 * Demo supplier profiles. Each covers a subset of the catalogue with its own price level,
 * naming convention and stock behaviour — to exercise matching, ranking and freshness logic.
 */
export type DemoProfile = { code: string; priceFactor: number; coverage: number; stockLevel: number; deliveryDays: number; namePrefix: string; unmatched?: boolean };

export const DEMO_PROFILES: Record<string, DemoProfile> = {
  alpha: { code: "alpha", priceFactor: 1.0, coverage: 0.9, stockLevel: 12, deliveryDays: 2, namePrefix: "" },
  beta: { code: "beta", priceFactor: 0.94, coverage: 0.7, stockLevel: 4, deliveryDays: 4, namePrefix: "PIECE " },
  gamma: { code: "gamma", priceFactor: 1.07, coverage: 0.6, stockLevel: 25, deliveryDays: 1, namePrefix: "", unmatched: true },
};

/** Deterministic pseudo-random in [0,1) from a string seed. */
export function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}
