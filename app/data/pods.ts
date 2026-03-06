// Southern Resident Killer Whale (SRKW) population data
// Source: Center for Whale Research annual census

export interface OrcaIndividual {
  id: string;
  name: string;
  pod: "J" | "K" | "L";
  sex: "M" | "F" | "U";
  birthYear: number;
  status: "alive" | "deceased" | "missing";
  mother?: string;
  notes?: string;
}

export interface PodInfo {
  id: "J" | "K" | "L";
  name: string;
  color: string;
  currentCount: number;
  description: string;
  typicalRange: string;
}

export const pods: PodInfo[] = [
  { id: "J", name: "J Pod", color: "#3b82f6", currentCount: 24, description: "Most frequently sighted in Puget Sound. Often first to arrive in spring.", typicalRange: "Puget Sound, San Juan Islands, Strait of Georgia" },
  { id: "K", name: "K Pod", color: "#22c55e", currentCount: 16, description: "Smaller pod, often travels with L Pod offshore. Identified by large dorsal fins.", typicalRange: "Outer coast, San Juan Islands (summer)" },
  { id: "L", name: "L Pod", color: "#f59e0b", currentCount: 33, description: "Largest pod, frequently splits into sub-groups. Most time offshore.", typicalRange: "Outer coast, Monterey to SE Alaska" },
];

// Key individuals people follow
export const notableOrcas: OrcaIndividual[] = [
  { id: "J35", name: "Tahlequah", pod: "J", sex: "F", birthYear: 1998, status: "alive", notes: "Carried dead calf for 17 days in 2018, became global symbol of SRKW plight." },
  { id: "J57", name: "Phoenix", pod: "J", sex: "F", birthYear: 2020, status: "alive", mother: "J35", notes: "Tahlequah's calf, born 2020. Closely monitored." },
  { id: "J26", name: "Mike", pod: "J", sex: "M", birthYear: 1991, status: "alive", notes: "Tall dorsal fin, frequently photographed." },
  { id: "J27", name: "Blackberry", pod: "J", sex: "M", birthYear: 1991, status: "alive", notes: "Large male, distinctive saddle patch." },
  { id: "L87", name: "Onyx", pod: "L", sex: "M", birthYear: 1992, status: "deceased", notes: "Known for joining other pods after mother's death. Died 2024." },
  { id: "L124", name: "Lucky", pod: "L", sex: "F", birthYear: 2015, status: "alive", notes: "Young female, reproductive future of L Pod." },
  { id: "K25", name: "Scoter", pod: "K", sex: "M", birthYear: 1991, status: "alive", notes: "Largest male in K Pod." },
  { id: "J56", name: "Tofino", pod: "J", sex: "F", birthYear: 2019, status: "alive", mother: "J31", notes: "Named after Canadian town. Active calf." },
];

// Historical population counts (July census)
export const populationHistory = [
  { year: 1976, count: 70 },
  { year: 1980, count: 83 },
  { year: 1985, count: 83 },
  { year: 1990, count: 91 },
  { year: 1995, count: 98 }, // Peak
  { year: 1996, count: 97 },
  { year: 1997, count: 92 },
  { year: 1998, count: 85 },
  { year: 1999, count: 83 },
  { year: 2000, count: 80 },
  { year: 2001, count: 78 },
  { year: 2005, count: 90 },
  { year: 2010, count: 86 },
  { year: 2011, count: 87 },
  { year: 2012, count: 85 },
  { year: 2013, count: 82 },
  { year: 2014, count: 78 },
  { year: 2015, count: 81 },
  { year: 2016, count: 83 },
  { year: 2017, count: 76 },
  { year: 2018, count: 74 },
  { year: 2019, count: 73 },
  { year: 2020, count: 72 },
  { year: 2021, count: 73 },
  { year: 2022, count: 73 },
  { year: 2023, count: 75 },
  { year: 2024, count: 75 },
  { year: 2025, count: 73 },
];

// Critical habitat areas
export interface HabitatZone {
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  type: "core" | "seasonal" | "transit" | "foraging";
  description: string;
}

export const criticalHabitat: HabitatZone[] = [
  { name: "San Juan Islands", lat: 48.53, lng: -123.05, radiusKm: 20, type: "core", description: "Primary summer habitat. Salmon Banks, Haro Strait." },
  { name: "Haro Strait", lat: 48.51, lng: -123.18, radiusKm: 8, type: "foraging", description: "Critical Chinook salmon foraging corridor." },
  { name: "Swanson Channel", lat: 48.75, lng: -123.23, radiusKm: 5, type: "foraging", description: "Key feeding area between Pender and Saltspring Islands." },
  { name: "Boundary Pass", lat: 48.77, lng: -123.10, radiusKm: 6, type: "transit", description: "Transit corridor between US and Canadian waters." },
  { name: "Strait of Juan de Fuca", lat: 48.37, lng: -123.80, radiusKm: 25, type: "transit", description: "East-west corridor. Salmon interception point." },
  { name: "Puget Sound Central", lat: 47.60, lng: -122.40, radiusKm: 30, type: "seasonal", description: "Winter Chinook runs attract J Pod." },
  { name: "Fraser River Mouth", lat: 49.10, lng: -123.30, radiusKm: 15, type: "foraging", description: "Major Chinook salmon return. Critical summer food source." },
  { name: "Swiftsure Bank", lat: 48.55, lng: -125.00, radiusKm: 15, type: "foraging", description: "Offshore foraging ground. All 3 pods use seasonally." },
  { name: "Monterey Bay", lat: 36.80, lng: -121.90, radiusKm: 20, type: "seasonal", description: "L Pod winter range. Increasing sightings of J Pod." },
  { name: "Columbia River Mouth", lat: 46.25, lng: -124.05, radiusKm: 15, type: "transit", description: "Major salmon river. Transit corridor for coastal movement." },
];

// Known threats
export const threats = [
  { name: "Chinook Salmon Decline", severity: "critical", description: "Primary prey species declining across all major river systems." },
  { name: "Vessel Noise & Disturbance", severity: "high", description: "Whale-watching boats, ferries, container ships interfere with echolocation." },
  { name: "Contaminants (PCBs/PBDEs)", severity: "high", description: "Bioaccumulated toxins. SRKWs are most contaminated marine mammals in the world." },
  { name: "Ship Strikes", severity: "moderate", description: "Risk from large vessels in shipping lanes that overlap habitat." },
  { name: "Underwater Noise (Sonar)", severity: "moderate", description: "Naval sonar exercises can cause behavioral disruption." },
  { name: "Climate Change", severity: "high", description: "Warming waters shift salmon timing and availability." },
  { name: "Inbreeding", severity: "moderate", description: "Small population size increases genetic risks." },
];
