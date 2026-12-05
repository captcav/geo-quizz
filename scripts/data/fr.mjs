// Données saisies à la main, combinées par scripts/build-data.mjs avec world-countries (mledoze, ODbL).
// Clé : code ISO alpha-2 (cca2).

// Entrées hors ONU retenues : États à reconnaissance partielle ou particuliers, et grands territoires.
export const EXTRA_STATES = ["VA", "XK", "PS", "TW"];
export const TERRITORIES = ["GL", "EH", "PR", "NC", "FK"];

// Nom affiché, quand celui de world-countries ne convient pas.
export const NAMES = {
  VA: "Vatican",
  CD: "République démocratique du Congo",
  MU: "Maurice",
  CV: "Cap-Vert",
  SZ: "Eswatini",
  EH: "Sahara occidental",
  ST: "Sao Tomé-et-Principe",
  PW: "Palaos",
  SA: "Arabie saoudite",
};

// Autres noms acceptés pour le pays.
export const ALT = {
  BY: ["Bélarus", "Belarus"], BA: ["Bosnie"], IE: ["Eire"], MK: ["Macédoine"], MD: ["Moldova"],
  NL: ["Hollande"], GB: ["Grande-Bretagne", "UK"], CZ: ["République tchèque"], TR: ["Türkiye"],
  VA: ["Cité du Vatican", "Saint-Siège"],
  CG: ["Congo-Brazzaville", "République du Congo"], CD: ["RDC", "RD Congo", "Congo-Kinshasa"],
  MU: ["Île Maurice"], CV: ["Cabo Verde", "Îles du Cap-Vert"], SZ: ["Swaziland"],
  ST: ["São Tomé-et-Príncipe", "Sao Tomé"], NG: ["Nigeria"], CF: ["Centrafrique"],
  MM: ["Myanmar"], VN: ["Vietnam"], TL: ["Timor-Leste"], AE: ["EAU", "Emirats"], KG: ["Kirghizie"],
  KR: ["République de Corée"], KP: ["République populaire démocratique de Corée"],
  US: ["USA", "États-Unis d'Amérique"], SV: ["El Salvador"], KN: ["Saint-Kitts-et-Nevis"],
  SR: ["Suriname"], FK: ["Malouines", "Îles Falkland", "Falkland"],
  FM: ["États fédérés de Micronésie"], PG: ["Papouasie"], PW: ["Palau"],
};

// Capitale en français, puis autres réponses acceptées (nom local ou anglais, autre capitale officielle).
export const CAPITALS = {
  // Europe
  AL: ["Tirana", "Tirane"], AD: ["Andorre-la-Vieille", "Andorra la Vella"], DE: ["Berlin"], AT: ["Vienne", "Wien"],
  BE: ["Bruxelles", "Brussel", "Brussels"], BY: ["Minsk"], BA: ["Sarajevo"], BG: ["Sofia", "Sofiya"],
  CY: ["Nicosie", "Nicosia", "Lefkosia"], HR: ["Zagreb"], DK: ["Copenhague", "Kobenhavn", "Copenhagen"],
  ES: ["Madrid"], EE: ["Tallinn", "Tallin"], FI: ["Helsinki", "Helsingfors"], FR: ["Paris"],
  GR: ["Athènes", "Athina", "Athens"], HU: ["Budapest"], IE: ["Dublin"], IS: ["Reykjavik"], IT: ["Rome", "Roma"],
  XK: ["Pristina", "Prishtina"], LV: ["Riga"], LI: ["Vaduz"], LT: ["Vilnius"], LU: ["Luxembourg"],
  MK: ["Skopje"], MT: ["La Valette", "Valletta"], MD: ["Chișinău", "Chisinau", "Kichinev"], MC: ["Monaco"],
  ME: ["Podgorica"], NO: ["Oslo"], NL: ["Amsterdam"], PL: ["Varsovie", "Warszawa", "Warsaw"],
  PT: ["Lisbonne", "Lisboa"], RO: ["Bucarest", "Bucuresti"], GB: ["Londres", "London"],
  RU: ["Moscou", "Moskva", "Moscow"], SM: ["Saint-Marin", "San Marino"], RS: ["Belgrade", "Beograd"],
  SK: ["Bratislava"], SI: ["Ljubljana"], SE: ["Stockholm"], CH: ["Berne", "Bern"], CZ: ["Prague", "Praha"],
  TR: ["Ankara"], UA: ["Kyiv", "Kiev"], VA: ["Vatican", "Cité du Vatican"],
  // Afrique
  ZA: ["Pretoria", "Le Cap", "Cape Town", "Bloemfontein"], DZ: ["Alger", "Algiers"], AO: ["Luanda"],
  BJ: ["Porto-Novo", "Cotonou"], BW: ["Gaborone"], BF: ["Ouagadougou"], BI: ["Gitega"], CM: ["Yaoundé"],
  KM: ["Moroni"], CG: ["Brazzaville"], CD: ["Kinshasa"], CI: ["Yamoussoukro"], DJ: ["Djibouti"],
  EG: ["Le Caire", "Cairo"], ER: ["Asmara"], ET: ["Addis-Abeba", "Addis Ababa"], GA: ["Libreville"],
  GM: ["Banjul"], GH: ["Accra"], GN: ["Conakry"], GQ: ["Malabo"], GW: ["Bissau"], MU: ["Port-Louis"],
  CV: ["Praia"], KE: ["Nairobi"], LS: ["Maseru"], LR: ["Monrovia"], LY: ["Tripoli"],
  MG: ["Antananarivo", "Tananarive"], MW: ["Lilongwe"], ML: ["Bamako"], MA: ["Rabat"], MR: ["Nouakchott"],
  MZ: ["Maputo"], NA: ["Windhoek"], NE: ["Niamey"], NG: ["Abuja"], UG: ["Kampala"], CF: ["Bangui"],
  RW: ["Kigali"], EH: ["Laâyoune", "El Aaiún"], ST: ["Sao Tomé", "São Tomé"], SN: ["Dakar"],
  SC: ["Victoria"], SL: ["Freetown"], SO: ["Mogadiscio", "Mogadishu"], SD: ["Khartoum"],
  SS: ["Djouba", "Juba"], SZ: ["Mbabane", "Lobamba"], TZ: ["Dodoma"], TD: ["N'Djaména", "Ndjamena"],
  TG: ["Lomé"], TN: ["Tunis"], ZM: ["Lusaka"], ZW: ["Harare"],
  // Asie
  AF: ["Kaboul", "Kabul"], SA: ["Riyad", "Riyadh"], AM: ["Erevan", "Yerevan"], AZ: ["Bakou", "Baku"],
  BH: ["Manama"], BD: ["Dacca", "Dhaka"], BT: ["Thimphou", "Thimphu"], MM: ["Naypyidaw", "Nay Pyi Taw"],
  BN: ["Bandar Seri Begawan"], KH: ["Phnom Penh"], CN: ["Pékin", "Beijing"], KP: ["Pyongyang"],
  KR: ["Séoul", "Seoul"], AE: ["Abou Dabi", "Abu Dhabi", "Abou Dhabi"], GE: ["Tbilissi", "Tbilisi"],
  IN: ["New Delhi", "Delhi"], ID: ["Jakarta"], IQ: ["Bagdad", "Baghdad"], IR: ["Téhéran", "Tehran"],
  IL: ["Jérusalem", "Tel-Aviv"], JP: ["Tokyo"], JO: ["Amman"], KZ: ["Astana"], KG: ["Bichkek", "Bishkek"],
  KW: ["Koweït", "Koweït City", "Kuwait City"], LA: ["Vientiane"], LB: ["Beyrouth", "Beirut"],
  MY: ["Kuala Lumpur"], MV: ["Malé"], MN: ["Oulan-Bator", "Ulaanbaatar", "Ulan Bator"],
  NP: ["Katmandou", "Kathmandu"], OM: ["Mascate", "Muscat"], UZ: ["Tachkent", "Tashkent"], PK: ["Islamabad"],
  PS: ["Ramallah", "Jérusalem-Est"], PH: ["Manille", "Manila"], QA: ["Doha"], SG: ["Singapour", "Singapore"],
  LK: ["Sri Jayawardenepura Kotte", "Kotte", "Colombo"], SY: ["Damas", "Damascus"],
  TJ: ["Douchanbé", "Dushanbe"], TW: ["Taipei"], TH: ["Bangkok"], TL: ["Dili"],
  TM: ["Achgabat", "Ashgabat"], VN: ["Hanoï"], YE: ["Sanaa", "Sana'a"],
  // Amérique du Nord, centrale et Caraïbes
  AG: ["Saint John's"], BS: ["Nassau"], BB: ["Bridgetown"], BZ: ["Belmopan"], CA: ["Ottawa"],
  CR: ["San José"], CU: ["La Havane", "Havana"], DM: ["Roseau"], US: ["Washington", "Washington D.C."],
  GD: ["Saint-Georges", "Saint George's"], GL: ["Nuuk"], GT: ["Guatemala", "Ciudad de Guatemala"],
  HT: ["Port-au-Prince"], HN: ["Tegucigalpa"], JM: ["Kingston"], MX: ["Mexico", "Ciudad de México"],
  NI: ["Managua"], PA: ["Panama"], PR: ["San Juan"], DO: ["Saint-Domingue", "Santo Domingo"],
  KN: ["Basseterre"], VC: ["Kingstown"], LC: ["Castries"], SV: ["San Salvador"],
  TT: ["Port-d'Espagne", "Port of Spain"],
  // Amérique du Sud
  AR: ["Buenos Aires"], BO: ["Sucre", "La Paz"], BR: ["Brasilia"], CL: ["Santiago", "Santiago du Chili"],
  CO: ["Bogota"], EC: ["Quito"], GY: ["Georgetown"], FK: ["Stanley"], PY: ["Asuncion"], PE: ["Lima"],
  SR: ["Paramaribo"], UY: ["Montevideo"], VE: ["Caracas"],
  // Océanie
  AU: ["Canberra"], FJ: ["Suva"], MH: ["Majuro"], SB: ["Honiara"], KI: ["Tarawa-Sud", "South Tarawa", "Tarawa"],
  FM: ["Palikir"], NR: ["Yaren"], NC: ["Nouméa"], NZ: ["Wellington"], PW: ["Ngerulmud"],
  PG: ["Port Moresby"], WS: ["Apia"], TO: ["Nukuʻalofa", "Nuku'alofa"], TV: ["Funafuti"], VU: ["Port-Vila"],
};

// Continents : par défaut d'après world-countries ; la Russie et la Turquie sont dans deux continents.
export const CONTINENTS = { RU: ["eu", "as"], TR: ["eu", "as"] };

// Union européenne (27).
export const EU = ["AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT",
  "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK"];

// Statut à signaler dans la page (territoires, reconnaissance partielle).
export const STATUS = {
  GL: "territoire autonome du Danemark", EH: "territoire au statut non réglé",
  PR: "territoire des États-Unis", NC: "collectivité française", FK: "territoire britannique revendiqué par l'Argentine",
  XK: "reconnaissance partielle", PS: "reconnaissance partielle", TW: "reconnaissance partielle",
};
