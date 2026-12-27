// Public membership of groups of countries, checked against general knowledge of late 2025.
// Members only affect trade cost and starting relations. Suspended members are left out.
export type Bloc = { id: string; kind: 'trade' | 'security' | 'forum'; members: string[] }
const list = (s: string) => s.split(' ')
const EU = 'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE'
const ASEAN = 'BRN KHM IDN LAO MYS MMR PHL SGP THA VNM'
export const BLOCS: Bloc[] = [
  { id: 'EU', kind: 'trade', members: list(EU) },
  { id: 'EFTA', kind: 'trade', members: list('ISL LIE NOR CHE') },
  { id: 'USMCA', kind: 'trade', members: list('USA CAN MEX') },
  { id: 'Mercosur', kind: 'trade', members: list('ARG BRA PRY URY BOL') },
  { id: 'CAN', kind: 'trade', members: list('BOL COL ECU PER') },
  { id: 'ASEAN', kind: 'trade', members: list(ASEAN + ' TLS') },
  { id: 'RCEP', kind: 'trade', members: list(ASEAN + ' CHN JPN KOR AUS NZL') },
  { id: 'CPTPP', kind: 'trade', members: list('AUS BRN CAN CHL JPN MYS MEX NZL PER SGP VNM GBR') },
  { id: 'GCC', kind: 'trade', members: list('BHR KWT OMN QAT SAU ARE') },
  { id: 'EAEU', kind: 'trade', members: list('RUS BLR KAZ KGZ ARM') },
  { id: 'ECOWAS', kind: 'trade', members: list('BEN CPV CIV GMB GHA GIN GNB LBR NGA SEN SLE TGO') },
  { id: 'EAC', kind: 'trade', members: list('BDI COD KEN RWA SSD TZA UGA SOM') },
  { id: 'SADC', kind: 'trade', members: list('AGO BWA COM COD SWZ LSO MDG MWI MUS MOZ NAM SYC ZAF TZA ZMB ZWE') },
  { id: 'CARICOM', kind: 'trade', members: list('ATG BHS BRB BLZ DMA GRD GUY HTI JAM KNA LCA VCT SUR TTO') },
  { id: 'NATO', kind: 'security', members: list('ALB BEL BGR CAN HRV CZE DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LTU LUX MNE NLD MKD NOR POL PRT ROU SVK SVN ESP SWE TUR GBR USA') },
  { id: 'BRICS', kind: 'forum', members: list('BRA RUS IND CHN ZAF EGY ETH IRN ARE IDN') },
]
/** Pairs that start tense. `basis` is a short neutral reason, shown in the game. `level` is the starting tension, a design choice. */
export type Dispute = { a: string; b: string; basis: 'territory' | 'sea' | 'status' | 'conflict' | 'ties' | 'rivalry' | 'water'; level: number }
const d = (a: string, b: string, basis: Dispute['basis'], level: number): Dispute => ({ a, b, basis, level })
export const DISPUTES: Dispute[] = [
  d('RUS', 'UKR', 'conflict', 75), d('BLR', 'UKR', 'conflict', 45), d('ISR', 'PSE', 'conflict', 70), d('ISR', 'IRN', 'conflict', 65),
  d('ISR', 'LBN', 'conflict', 55), d('ISR', 'SYR', 'territory', 50), d('SAU', 'YEM', 'conflict', 45), d('COD', 'RWA', 'conflict', 55),
  d('IND', 'PAK', 'territory', 55), d('IND', 'CHN', 'territory', 40), d('AFG', 'PAK', 'territory', 45), d('THA', 'KHM', 'territory', 45),
  d('ARM', 'AZE', 'territory', 40), d('ETH', 'ERI', 'territory', 45), d('SDN', 'SSD', 'territory', 35), d('VEN', 'GUY', 'territory', 40),
  d('RUS', 'GEO', 'territory', 40), d('RUS', 'JPN', 'territory', 30), d('ARG', 'GBR', 'territory', 20), d('SRB', 'XKX', 'status', 40),
  d('CHN', 'TWN', 'status', 50), d('CYP', 'TUR', 'status', 35), d('GRC', 'TUR', 'sea', 25), d('CHN', 'PHL', 'sea', 40),
  d('CHN', 'VNM', 'sea', 25), d('CHN', 'JPN', 'sea', 30), d('BOL', 'CHL', 'ties', 18), d('KOR', 'PRK', 'ties', 50),
  d('JPN', 'PRK', 'ties', 40), d('USA', 'PRK', 'ties', 45), d('USA', 'IRN', 'ties', 50), d('USA', 'CUB', 'ties', 30),
  d('USA', 'VEN', 'ties', 40), d('MAR', 'DZA', 'ties', 40), d('SAU', 'IRN', 'rivalry', 30), d('USA', 'CHN', 'rivalry', 35),
  d('USA', 'RUS', 'rivalry', 40), d('EGY', 'ETH', 'water', 35),
]
