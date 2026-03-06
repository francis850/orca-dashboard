// Strike data sourced from austinhollan/iran-conflict-monitor + public reporting
// Each strike has coordinates, date, attacker, target type, and confidence level

export interface Strike {
  id: number;
  date: string;
  lat: number;
  lng: number;
  attacker: "US" | "Israel" | "US/Israel" | "Iran" | "Unknown";
  target: string;
  type: "air_base" | "nuclear" | "missile_base" | "naval" | "radar" | "command" | "infrastructure" | "drone_facility" | "other";
  confidence: "confirmed" | "unconfirmed" | "disputed";
  source?: string;
  description: string;
}

export const strikes: Strike[] = [
  // Feb 28 - Opening strikes (Operation Epic Fury)
  { id: 1, date: "2026-02-28", lat: 33.4736, lng: 51.9281, attacker: "US/Israel", target: "Natanz Nuclear Complex", type: "nuclear", confidence: "confirmed", description: "Major strikes on uranium enrichment facility. Satellite imagery confirms damage to multiple buildings.", source: "Maxar/NPR" },
  { id: 2, date: "2026-02-28", lat: 33.7219, lng: 51.7267, attacker: "US/Israel", target: "Fordow Nuclear Facility", type: "nuclear", confidence: "confirmed", description: "Underground enrichment facility struck. SkyFi case study published.", source: "SkyFi/Planet Labs" },
  { id: 3, date: "2026-02-28", lat: 32.6546, lng: 51.6780, attacker: "Israel", target: "Isfahan Nuclear Technology Centre", type: "nuclear", confidence: "confirmed", description: "Before/after satellite images show damage to multiple buildings.", source: "Maxar/BBC" },
  { id: 4, date: "2026-02-28", lat: 38.0792, lng: 46.2887, attacker: "US", target: "Tabriz Missile Base", type: "missile_base", confidence: "confirmed", description: "Planet Labs before/after imagery (Feb 23 vs Mar 1) shows extensive damage.", source: "Planet Labs/RFE-RL" },
  { id: 5, date: "2026-02-28", lat: 35.6892, lng: 51.3890, attacker: "Israel", target: "Supreme Leader Compound, Tehran", type: "command", confidence: "confirmed", description: "Strike that killed Supreme Leader Khamenei. Satellite confirms damage.", source: "Multiple" },
  { id: 6, date: "2026-02-28", lat: 25.3792, lng: 57.7781, attacker: "US", target: "Konarak Naval/Drone Facilities", type: "drone_facility", confidence: "confirmed", description: "Extensive damage to air, drone, and naval facilities near strategic port.", source: "India Today/Satellite" },
  { id: 7, date: "2026-02-28", lat: 29.4753, lng: 60.8806, attacker: "US", target: "Zahedan Airbase Radar", type: "radar", confidence: "confirmed", description: "Radar system destroyed. Satellite imagery confirms.", source: "CBS News" },
  { id: 8, date: "2026-02-28", lat: 35.2350, lng: 53.1820, attacker: "US/Israel", target: "Choqa Balk-e Drone Facility", type: "drone_facility", confidence: "confirmed", description: "Drone production/storage facility struck.", source: "Satellite imagery" },

  // Feb 28 - Iranian retaliation
  { id: 9, date: "2026-02-28", lat: 25.2854, lng: 51.5310, attacker: "Iran", target: "Al-Udeid Air Base, Qatar", type: "air_base", confidence: "confirmed", description: "Iranian missile strikes on major US air base. AN/FPS-132 radar damaged.", source: "Clash Report/Satellite" },
  { id: 10, date: "2026-02-28", lat: 31.7683, lng: 35.2137, attacker: "Iran", target: "Israel (multiple targets)", type: "other", confidence: "confirmed", description: "Ballistic missile barrage toward Israel. Iron Dome/Arrow intercepts.", source: "OREF/IDF" },

  // Mar 1-3 - Continued strikes
  { id: 11, date: "2026-03-01", lat: 32.4279, lng: 53.6880, attacker: "US", target: "IRGC positions, central Iran", type: "command", confidence: "confirmed", description: "Continued strikes on IRGC military infrastructure.", source: "CENTCOM" },
  { id: 12, date: "2026-03-02", lat: 34.3142, lng: 47.0650, attacker: "US/Israel", target: "Iran-Iraq border positions", type: "other", confidence: "confirmed", description: "Strikes along Iran-Iraq border, possibly clearing path for Kurdish advance.", source: "Soufan Center" },
  { id: 13, date: "2026-03-03", lat: 33.3152, lng: 44.3661, attacker: "Iran", target: "US facilities, Iraq", type: "other", confidence: "unconfirmed", description: "Reported Iranian strikes on US positions in Iraq.", source: "Multiple/unverified" },

  // Mar 4-5 - Widening conflict
  { id: 14, date: "2026-03-04", lat: 39.2088, lng: 45.4122, attacker: "Iran", target: "Nakhchivan Airport, Azerbaijan", type: "infrastructure", confidence: "confirmed", description: "Iranian drones strike airport in Azerbaijani exclave. First spillover to Caucasus.", source: "Azerbaijan MFA/NPR" },
  { id: 15, date: "2026-03-04", lat: 36.5, lng: 36.2, attacker: "Iran", target: "Missile over Turkey (intercepted)", type: "other", confidence: "confirmed", description: "NATO intercepted Iranian ballistic missile headed toward Turkish airspace. Debris in Hatay.", source: "NATO/Al Jazeera/France 24" },

  // Kurdish front
  { id: 16, date: "2026-03-03", lat: 35.4547, lng: 46.2661, attacker: "Iran", target: "Kurdish positions, Iran-Iraq border", type: "other", confidence: "confirmed", description: "IRGC drone strikes on Kurdish CPFIK positions.", source: "Iran International" },
  { id: 17, date: "2026-03-04", lat: 36.1901, lng: 44.0090, attacker: "US/Israel", target: "Iranian border posts, western Iran", type: "other", confidence: "unconfirmed", description: "Intensified strikes on border posts possibly clearing path for Kurdish ground advance.", source: "Special Eurasia" },

  // Mar 5 - Escalation
  { id: 18, date: "2026-03-05", lat: 35.7219, lng: 51.3347, attacker: "Israel", target: "Senior IRGC commander, Tehran", type: "command", confidence: "confirmed", description: "IDF strike on high-ranking Iranian commander in Tehran. Confirmed by IDF and Russian media.", source: "Kommersant/IDF" },
  { id: 19, date: "2026-03-05", lat: 32.8, lng: 52.1, attacker: "US", target: "School compound (civilian casualties reported)", type: "infrastructure", confidence: "disputed", description: "Reports of US strike on school in Iran with 150+ casualties. Pentagon denies targeting civilians, claims military facility.", source: "Tageblatt/Multiple" },
  { id: 20, date: "2026-03-05", lat: 39.2088, lng: 45.4122, attacker: "Iran", target: "Azerbaijan (continued drone attacks)", type: "infrastructure", confidence: "confirmed", description: "Continued Iranian drone attacks on Azerbaijan. Montenegro and Morocco condemn attacks.", source: "APA/Trend" },

  // Mar 6 - New wave + diplomatic
  { id: 21, date: "2026-03-06", lat: 33.0, lng: 52.0, attacker: "Israel", target: "Iranian missile infrastructure (new wave)", type: "missile_base", confidence: "confirmed", description: "Israel reports new wave of strikes targeting Iranian missile production. IDF claims missile threat 'eliminated'.", source: "YNet/Norwegian media" },
  { id: 22, date: "2026-03-06", lat: 27.1832, lng: 56.2747, attacker: "Iran", target: "Strait of Hormuz shipping lanes (blockade)", type: "naval", confidence: "confirmed", description: "IRGC naval forces restrict shipping in Strait of Hormuz. Greenpeace warns of ecological disaster. Oil prices surge 10%+.", source: "Middle East Eye/HNA/Vedomosti" },
];

export const militaryAssets = [
  { id: 1, type: "carrier_group", name: "USS Eisenhower CSG", lat: 25.0, lng: 56.5, nation: "US", status: "active" },
  { id: 2, type: "carrier_group", name: "USS Lincoln CSG", lat: 23.5, lng: 58.0, nation: "US", status: "active" },
  { id: 3, type: "air_base", name: "Al-Udeid Air Base", lat: 25.1172, lng: 51.3150, nation: "US", status: "damaged" },
  { id: 4, type: "air_base", name: "Al Dhafra Air Base", lat: 24.2483, lng: 54.5475, nation: "US", status: "active" },
  { id: 5, type: "air_base", name: "Incirlik Air Base", lat: 37.0021, lng: 35.4259, nation: "US/Turkey", status: "restricted" },
  { id: 6, type: "tanker_hub", name: "KC-135 Operations, Qatar", lat: 25.2854, lng: 51.5310, nation: "US", status: "active" },
];
