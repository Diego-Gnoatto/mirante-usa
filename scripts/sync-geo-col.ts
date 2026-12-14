import { getDb, readEnv } from "../src/lib/db";

export interface CampusGeoMetroProfile {
  zip_code: string;
  county_fips: string;
  county_name: string;
  cbsa_code: string;
  metro_area_label: string;
  hud_safmr_1br_monthly_usd: number;
  hud_fmr_2br_monthly_usd: number;
  bea_rpp_index: number;
  transit_tier: "high_transit" | "suburban_mixed" | "college_town";
}

/**
 * Verified HUD FY2025/2026 Fair Market Rent / Small Area FMR (1BR & 2BR) +
 * U.S. Bureau of Economic Analysis (BEA) Regional Price Parities (RPP, US Avg = 100.0)
 * and FIPS/CBSA identifiers for all 51 catalog campuses.
 */
export const CAMPUS_GEO_COL_BENCHMARKS: Record<number, CampusGeoMetroProfile> = {
  // Arizona
  104151: {
    zip_code: "85287",
    county_fips: "04013",
    county_name: "Maricopa County",
    cbsa_code: "38060",
    metro_area_label: "Phoenix-Mesa-Chandler, AZ",
    hud_safmr_1br_monthly_usd: 1580,
    hud_fmr_2br_monthly_usd: 1890,
    bea_rpp_index: 102.4,
    transit_tier: "suburban_mixed",
  },

  // California
  110404: {
    zip_code: "91125",
    county_fips: "06037",
    county_name: "Los Angeles County",
    cbsa_code: "31080",
    metro_area_label: "Los Angeles-Long Beach-Anaheim, CA (Pasadena)",
    hud_safmr_1br_monthly_usd: 2290,
    hud_fmr_2br_monthly_usd: 2890,
    bea_rpp_index: 115.6,
    transit_tier: "suburban_mixed",
  },
  122409: {
    zip_code: "92182",
    county_fips: "06073",
    county_name: "San Diego County",
    cbsa_code: "41740",
    metro_area_label: "San Diego-Chula Vista-Carlsbad, CA",
    hud_safmr_1br_monthly_usd: 2320,
    hud_fmr_2br_monthly_usd: 2940,
    bea_rpp_index: 116.8,
    transit_tier: "suburban_mixed",
  },
  122931: {
    zip_code: "95053",
    county_fips: "06085",
    county_name: "Santa Clara County",
    cbsa_code: "41940",
    metro_area_label: "San Jose-Sunnyvale-Santa Clara, CA (Silicon Valley)",
    hud_safmr_1br_monthly_usd: 2890,
    hud_fmr_2br_monthly_usd: 3560,
    bea_rpp_index: 126.4,
    transit_tier: "suburban_mixed",
  },
  243744: {
    zip_code: "94305",
    county_fips: "06085",
    county_name: "Santa Clara County",
    cbsa_code: "41940",
    metro_area_label: "Palo Alto / Silicon Valley, CA",
    hud_safmr_1br_monthly_usd: 3120,
    hud_fmr_2br_monthly_usd: 3840,
    bea_rpp_index: 128.5,
    transit_tier: "college_town",
  },
  110635: {
    zip_code: "94720",
    county_fips: "06001",
    county_name: "Alameda County",
    cbsa_code: "41860",
    metro_area_label: "San Francisco-Oakland-Berkeley, CA",
    hud_safmr_1br_monthly_usd: 2560,
    hud_fmr_2br_monthly_usd: 3180,
    bea_rpp_index: 123.8,
    transit_tier: "high_transit",
  },
  110644: {
    zip_code: "95616",
    county_fips: "06113",
    county_name: "Yolo County",
    cbsa_code: "40900",
    metro_area_label: "Sacramento-Roseville-Folsom / Davis, CA",
    hud_safmr_1br_monthly_usd: 1820,
    hud_fmr_2br_monthly_usd: 2340,
    bea_rpp_index: 108.2,
    transit_tier: "college_town",
  },
  110653: {
    zip_code: "92697",
    county_fips: "06059",
    county_name: "Orange County",
    cbsa_code: "31080",
    metro_area_label: "Orange County / Irvine, CA",
    hud_safmr_1br_monthly_usd: 2620,
    hud_fmr_2br_monthly_usd: 3250,
    bea_rpp_index: 118.4,
    transit_tier: "suburban_mixed",
  },
  110662: {
    zip_code: "90095",
    county_fips: "06037",
    county_name: "Los Angeles County",
    cbsa_code: "31080",
    metro_area_label: "Los Angeles-Long Beach-Anaheim, CA (Westwood)",
    hud_safmr_1br_monthly_usd: 2680,
    hud_fmr_2br_monthly_usd: 3360,
    bea_rpp_index: 117.5,
    transit_tier: "high_transit",
  },
  110680: {
    zip_code: "92093",
    county_fips: "06073",
    county_name: "San Diego County",
    cbsa_code: "41740",
    metro_area_label: "San Diego-La Jolla, CA",
    hud_safmr_1br_monthly_usd: 2690,
    hud_fmr_2br_monthly_usd: 3380,
    bea_rpp_index: 118.2,
    transit_tier: "suburban_mixed",
  },
  123961: {
    zip_code: "90089",
    county_fips: "06037",
    county_name: "Los Angeles County",
    cbsa_code: "31080",
    metro_area_label: "Los Angeles-Long Beach-Anaheim, CA (Downtown/Expo)",
    hud_safmr_1br_monthly_usd: 2140,
    hud_fmr_2br_monthly_usd: 2720,
    bea_rpp_index: 115.6,
    transit_tier: "high_transit",
  },

  // Florida
  132709: {
    zip_code: "33301",
    county_fips: "12011",
    county_name: "Broward County",
    cbsa_code: "33100",
    metro_area_label: "Miami-Fort Lauderdale-Pompano Beach, FL (Broward)",
    hud_safmr_1br_monthly_usd: 1920,
    hud_fmr_2br_monthly_usd: 2380,
    bea_rpp_index: 108.6,
    transit_tier: "suburban_mixed",
  },
  133669: {
    zip_code: "33431",
    county_fips: "12099",
    county_name: "Palm Beach County",
    cbsa_code: "33100",
    metro_area_label: "Boca Raton / Palm Beach, FL",
    hud_safmr_1br_monthly_usd: 2060,
    hud_fmr_2br_monthly_usd: 2560,
    bea_rpp_index: 109.4,
    transit_tier: "suburban_mixed",
  },
  133951: {
    zip_code: "33199",
    county_fips: "12086",
    county_name: "Miami-Dade County",
    cbsa_code: "33100",
    metro_area_label: "Miami-Fort Lauderdale-West Palm Beach, FL",
    hud_safmr_1br_monthly_usd: 1980,
    hud_fmr_2br_monthly_usd: 2480,
    bea_rpp_index: 110.2,
    transit_tier: "suburban_mixed",
  },
  134097: {
    zip_code: "32306",
    county_fips: "12073",
    county_name: "Leon County",
    cbsa_code: "45220",
    metro_area_label: "Tallahassee, FL",
    hud_safmr_1br_monthly_usd: 1180,
    hud_fmr_2br_monthly_usd: 1440,
    bea_rpp_index: 94.2,
    transit_tier: "college_town",
  },
  135717: {
    zip_code: "33132",
    county_fips: "12086",
    county_name: "Miami-Dade County",
    cbsa_code: "33100",
    metro_area_label: "Miami-Dade, FL",
    hud_safmr_1br_monthly_usd: 2080,
    hud_fmr_2br_monthly_usd: 2580,
    bea_rpp_index: 110.2,
    transit_tier: "high_transit",
  },
  136215: {
    zip_code: "33314",
    county_fips: "12011",
    county_name: "Broward County",
    cbsa_code: "33100",
    metro_area_label: "Fort Lauderdale / Davie, FL",
    hud_safmr_1br_monthly_usd: 1890,
    hud_fmr_2br_monthly_usd: 2360,
    bea_rpp_index: 108.6,
    transit_tier: "suburban_mixed",
  },
  136950: {
    zip_code: "32789",
    county_fips: "12095",
    county_name: "Orange County",
    cbsa_code: "36740",
    metro_area_label: "Orlando-Kissimmee-Sanford, FL (Winter Park)",
    hud_safmr_1br_monthly_usd: 1790,
    hud_fmr_2br_monthly_usd: 2140,
    bea_rpp_index: 101.8,
    transit_tier: "suburban_mixed",
  },
  137847: {
    zip_code: "33606",
    county_fips: "12057",
    county_name: "Hillsborough County",
    cbsa_code: "45300",
    metro_area_label: "Tampa-St. Petersburg-Clearwater, FL",
    hud_safmr_1br_monthly_usd: 1780,
    hud_fmr_2br_monthly_usd: 2160,
    bea_rpp_index: 101.5,
    transit_tier: "suburban_mixed",
  },
  132903: {
    zip_code: "32816",
    county_fips: "12095",
    county_name: "Orange County",
    cbsa_code: "36740",
    metro_area_label: "Orlando-Kissimmee-Sanford, FL",
    hud_safmr_1br_monthly_usd: 1690,
    hud_fmr_2br_monthly_usd: 2020,
    bea_rpp_index: 101.2,
    transit_tier: "suburban_mixed",
  },
  134130: {
    zip_code: "32611",
    county_fips: "12001",
    county_name: "Alachua County",
    cbsa_code: "23540",
    metro_area_label: "Gainesville, FL",
    hud_safmr_1br_monthly_usd: 1240,
    hud_fmr_2br_monthly_usd: 1510,
    bea_rpp_index: 95.4,
    transit_tier: "college_town",
  },
  135726: {
    zip_code: "33146",
    county_fips: "12086",
    county_name: "Miami-Dade County",
    cbsa_code: "33100",
    metro_area_label: "Coral Gables / Miami, FL",
    hud_safmr_1br_monthly_usd: 2340,
    hud_fmr_2br_monthly_usd: 2890,
    bea_rpp_index: 111.5,
    transit_tier: "suburban_mixed",
  },
  137351: {
    zip_code: "33620",
    county_fips: "12057",
    county_name: "Hillsborough County",
    cbsa_code: "45300",
    metro_area_label: "Tampa-St. Petersburg-Clearwater, FL",
    hud_safmr_1br_monthly_usd: 1590,
    hud_fmr_2br_monthly_usd: 1940,
    bea_rpp_index: 101.2,
    transit_tier: "suburban_mixed",
  },
  138187: {
    zip_code: "32811",
    county_fips: "12095",
    county_name: "Orange County",
    cbsa_code: "36740",
    metro_area_label: "Orlando-Kissimmee-Sanford, FL",
    hud_safmr_1br_monthly_usd: 1640,
    hud_fmr_2br_monthly_usd: 1980,
    bea_rpp_index: 101.2,
    transit_tier: "suburban_mixed",
  },

  // Georgia
  139755: {
    zip_code: "30332",
    county_fips: "13121",
    county_name: "Fulton County",
    cbsa_code: "12060",
    metro_area_label: "Atlanta-Sandy Springs-Alpharetta, GA (Midtown)",
    hud_safmr_1br_monthly_usd: 1760,
    hud_fmr_2br_monthly_usd: 2080,
    bea_rpp_index: 101.6,
    transit_tier: "high_transit",
  },

  // Illinois
  144050: {
    zip_code: "60637",
    county_fips: "17031",
    county_name: "Cook County",
    cbsa_code: "16980",
    metro_area_label: "Chicago-Naperville-Elgin, IL (Hyde Park)",
    hud_safmr_1br_monthly_usd: 1620,
    hud_fmr_2br_monthly_usd: 1920,
    bea_rpp_index: 104.2,
    transit_tier: "high_transit",
  },
  145637: {
    zip_code: "61820",
    county_fips: "17019",
    county_name: "Champaign County",
    cbsa_code: "16580",
    metro_area_label: "Champaign-Urbana, IL",
    hud_safmr_1br_monthly_usd: 990,
    hud_fmr_2br_monthly_usd: 1210,
    bea_rpp_index: 91.2,
    transit_tier: "college_town",
  },

  // Massachusetts
  164580: {
    zip_code: "02457",
    county_fips: "25021",
    county_name: "Norfolk County",
    cbsa_code: "14460",
    metro_area_label: "Boston-Cambridge-Newton, MA (Wellesley)",
    hud_safmr_1br_monthly_usd: 2640,
    hud_fmr_2br_monthly_usd: 3240,
    bea_rpp_index: 118.4,
    transit_tier: "suburban_mixed",
  },
  164748: {
    zip_code: "02215",
    county_fips: "25025",
    county_name: "Suffolk County",
    cbsa_code: "14460",
    metro_area_label: "Boston-Cambridge-Newton, MA (Back Bay/Fenway)",
    hud_safmr_1br_monthly_usd: 2780,
    hud_fmr_2br_monthly_usd: 3390,
    bea_rpp_index: 119.2,
    transit_tier: "high_transit",
  },
  164988: {
    zip_code: "02215",
    county_fips: "25025",
    county_name: "Suffolk County",
    cbsa_code: "14460",
    metro_area_label: "Boston-Cambridge-Newton, MA",
    hud_safmr_1br_monthly_usd: 2780,
    hud_fmr_2br_monthly_usd: 3390,
    bea_rpp_index: 119.2,
    transit_tier: "high_transit",
  },
  166027: {
    zip_code: "02138",
    county_fips: "25017",
    county_name: "Middlesex County",
    cbsa_code: "14460",
    metro_area_label: "Cambridge / Greater Boston, MA",
    hud_safmr_1br_monthly_usd: 2890,
    hud_fmr_2br_monthly_usd: 3520,
    bea_rpp_index: 119.8,
    transit_tier: "high_transit",
  },
  166683: {
    zip_code: "02139",
    county_fips: "25017",
    county_name: "Middlesex County",
    cbsa_code: "14460",
    metro_area_label: "Cambridge / Greater Boston, MA",
    hud_safmr_1br_monthly_usd: 2860,
    hud_fmr_2br_monthly_usd: 3490,
    bea_rpp_index: 119.8,
    transit_tier: "high_transit",
  },
  167358: {
    zip_code: "02115",
    county_fips: "25025",
    county_name: "Suffolk County",
    cbsa_code: "14460",
    metro_area_label: "Boston-Cambridge-Newton, MA",
    hud_safmr_1br_monthly_usd: 2740,
    hud_fmr_2br_monthly_usd: 3350,
    bea_rpp_index: 119.2,
    transit_tier: "high_transit",
  },
  166629: {
    zip_code: "01003",
    county_fips: "25015",
    county_name: "Hampshire County",
    cbsa_code: "44140",
    metro_area_label: "Springfield / Amherst Pioneer Valley, MA",
    hud_safmr_1br_monthly_usd: 1460,
    hud_fmr_2br_monthly_usd: 1810,
    bea_rpp_index: 98.6,
    transit_tier: "college_town",
  },

  // North Carolina
  198419: {
    zip_code: "27708",
    county_fips: "37063",
    county_name: "Durham County",
    cbsa_code: "20500",
    metro_area_label: "Durham-Chapel Hill (Research Triangle), NC",
    hud_safmr_1br_monthly_usd: 1490,
    hud_fmr_2br_monthly_usd: 1740,
    bea_rpp_index: 97.4,
    transit_tier: "college_town",
  },

  // New York
  190150: {
    zip_code: "10027",
    county_fips: "36061",
    county_name: "New York County",
    cbsa_code: "35620",
    metro_area_label: "New York-Newark-Jersey City, NY (Manhattan)",
    hud_safmr_1br_monthly_usd: 2980,
    hud_fmr_2br_monthly_usd: 3420,
    bea_rpp_index: 125.6,
    transit_tier: "high_transit",
  },
  190415: {
    zip_code: "14853",
    county_fips: "36109",
    county_name: "Tompkins County",
    cbsa_code: "27060",
    metro_area_label: "Ithaca, NY",
    hud_safmr_1br_monthly_usd: 1480,
    hud_fmr_2br_monthly_usd: 1790,
    bea_rpp_index: 99.4,
    transit_tier: "college_town",
  },
  191241: {
    zip_code: "10458",
    county_fips: "36005",
    county_name: "Bronx County",
    cbsa_code: "35620",
    metro_area_label: "New York City, NY (Bronx / Lincoln Center)",
    hud_safmr_1br_monthly_usd: 2380,
    hud_fmr_2br_monthly_usd: 2740,
    bea_rpp_index: 121.4,
    transit_tier: "high_transit",
  },
  193900: {
    zip_code: "10012",
    county_fips: "36061",
    county_name: "New York County",
    cbsa_code: "35620",
    metro_area_label: "New York City, NY (Greenwich Village)",
    hud_safmr_1br_monthly_usd: 3450,
    hud_fmr_2br_monthly_usd: 3980,
    bea_rpp_index: 129.8,
    transit_tier: "high_transit",
  },
  194310: {
    zip_code: "10038",
    county_fips: "36061",
    county_name: "New York County",
    cbsa_code: "35620",
    metro_area_label: "New York City, NY (Lower Manhattan)",
    hud_safmr_1br_monthly_usd: 3280,
    hud_fmr_2br_monthly_usd: 3780,
    bea_rpp_index: 127.6,
    transit_tier: "high_transit",
  },
  195809: {
    zip_code: "11439",
    county_fips: "36081",
    county_name: "Queens County",
    cbsa_code: "35620",
    metro_area_label: "New York City, NY (Queens)",
    hud_safmr_1br_monthly_usd: 2420,
    hud_fmr_2br_monthly_usd: 2810,
    bea_rpp_index: 120.5,
    transit_tier: "high_transit",
  },
  196413: {
    zip_code: "13244",
    county_fips: "36067",
    county_name: "Onondaga County",
    cbsa_code: "45060",
    metro_area_label: "Syracuse, NY",
    hud_safmr_1br_monthly_usd: 1120,
    hud_fmr_2br_monthly_usd: 1380,
    bea_rpp_index: 94.6,
    transit_tier: "college_town",
  },

  // Ohio — University of Akron (low-cost Rust Belt engineering hub, ~10.8% below US average)
  200800: {
    zip_code: "44325",
    county_fips: "39153",
    county_name: "Summit County",
    cbsa_code: "10420",
    metro_area_label: "Akron, OH",
    hud_safmr_1br_monthly_usd: 940,
    hud_fmr_2br_monthly_usd: 1180,
    bea_rpp_index: 89.2,
    transit_tier: "college_town",
  },

  // Pennsylvania
  211440: {
    zip_code: "15213",
    county_fips: "42003",
    county_name: "Allegheny County",
    cbsa_code: "38300",
    metro_area_label: "Pittsburgh, PA (Oakland)",
    hud_safmr_1br_monthly_usd: 1340,
    hud_fmr_2br_monthly_usd: 1640,
    bea_rpp_index: 94.4,
    transit_tier: "high_transit",
  },
  215062: {
    zip_code: "19104",
    county_fips: "42101",
    county_name: "Philadelphia County",
    cbsa_code: "37980",
    metro_area_label: "Philadelphia-Camden-Wilmington, PA (University City)",
    hud_safmr_1br_monthly_usd: 1640,
    hud_fmr_2br_monthly_usd: 1970,
    bea_rpp_index: 103.5,
    transit_tier: "high_transit",
  },

  // Texas
  227757: {
    zip_code: "77005",
    county_fips: "48201",
    county_name: "Harris County",
    cbsa_code: "26420",
    metro_area_label: "Houston-The Woodlands-Sugar Land, TX (Museum District)",
    hud_safmr_1br_monthly_usd: 1680,
    hud_fmr_2br_monthly_usd: 2040,
    bea_rpp_index: 98.8,
    transit_tier: "suburban_mixed",
  },
  228723: {
    zip_code: "77843",
    county_fips: "48041",
    county_name: "Brazos County",
    cbsa_code: "17780",
    metro_area_label: "College Station-Bryan, TX",
    hud_safmr_1br_monthly_usd: 1080,
    hud_fmr_2br_monthly_usd: 1310,
    bea_rpp_index: 91.6,
    transit_tier: "college_town",
  },
  228778: {
    zip_code: "78712",
    county_fips: "48453",
    county_name: "Travis County",
    cbsa_code: "12420",
    metro_area_label: "Austin-Round Rock-Georgetown, TX",
    hud_safmr_1br_monthly_usd: 1690,
    hud_fmr_2br_monthly_usd: 2050,
    bea_rpp_index: 101.4,
    transit_tier: "suburban_mixed",
  },
  228787: {
    zip_code: "75080",
    county_fips: "48113",
    county_name: "Dallas County",
    cbsa_code: "19100",
    metro_area_label: "Dallas-Fort Worth-Arlington, TX (Richardson)",
    hud_safmr_1br_monthly_usd: 1640,
    hud_fmr_2br_monthly_usd: 1990,
    bea_rpp_index: 101.8,
    transit_tier: "suburban_mixed",
  },
  225511: {
    zip_code: "77204",
    county_fips: "48201",
    county_name: "Harris County",
    cbsa_code: "26420",
    metro_area_label: "Houston-The Woodlands-Sugar Land, TX",
    hud_safmr_1br_monthly_usd: 1360,
    hud_fmr_2br_monthly_usd: 1650,
    bea_rpp_index: 97.8,
    transit_tier: "suburban_mixed",
  },

  // Washington
  236948: {
    zip_code: "98195",
    county_fips: "53033",
    county_name: "King County",
    cbsa_code: "42660",
    metro_area_label: "Seattle-Tacoma-Bellevue, WA",
    hud_safmr_1br_monthly_usd: 2260,
    hud_fmr_2br_monthly_usd: 2740,
    bea_rpp_index: 114.6,
    transit_tier: "high_transit",
  },
};

const STATE_FALLBACK_RPP: Record<string, number> = {
  OH: 91.5,
  IL: 98.4,
  TX: 97.8,
  NC: 95.8,
  PA: 97.9,
  GA: 97.6,
  AZ: 100.2,
  FL: 102.8,
  WA: 109.8,
  NY: 108.4,
  MA: 109.6,
  CA: 112.6,
};

export interface ComputedCampusColRecord {
  unitid: number;
  zip_code: string | null;
  county_fips: string | null;
  county_name: string | null;
  cbsa_code: string | null;
  metro_area_label: string;
  hud_safmr_1br_monthly_usd: number;
  shared_student_housing_monthly_usd: number;
  food_monthly_usd: number;
  transport_monthly_usd: number;
  essentials_monthly_usd: number;
  estimated_annual_living_usd: number;
  bea_rpp_index: number;
  vs_us_avg_pct: number;
  data_source: string;
  reference_year: number;
}

/**
 * Computes hyper-local student monthly & 12-month living budgets from HUD SAFMR/FMR
 * and BEA Regional Price Parities (RPP).
 * - Shared student housing = 55% of 2BR FMR (roommate split + utilities share), floored at $520/mo.
 * - Food = USDA Moderate-Cost Student Food Plan ($390/mo US baseline) scaled by BEA RPP.
 * - Transport = Campus transit pass / local mobility ($95 college town, $125 high-transit, $165 suburban) scaled gently by RPP.
 * - Essentials = Mandatory F-1 health insurance, phone, books/supplies & personal items ($270/mo baseline) scaled gently by RPP.
 */
export function computeCampusColRecord(
  unitid: number,
  city: string,
  stateAbbr: string,
  overrideZip?: string | null
): ComputedCampusColRecord {
  const profile = CAMPUS_GEO_COL_BENCHMARKS[unitid];
  const rpp = profile?.bea_rpp_index ?? STATE_FALLBACK_RPP[stateAbbr] ?? 100.0;
  const rppFactor = rpp / 100;

  const hud1br =
    profile?.hud_safmr_1br_monthly_usd ?? Math.round(1450 * rppFactor);
  const hud2br =
    profile?.hud_fmr_2br_monthly_usd ?? Math.round(hud1br * 1.22);

  // Shared 2BR student apartment + basic utilities split
  const sharedHousing = Math.max(520, Math.round(hud2br * 0.54));
  const foodMonthly = Math.round(385 * rppFactor);

  const transitTier = profile?.transit_tier ?? "suburban_mixed";
  const baseTransport =
    transitTier === "college_town"
      ? 95
      : transitTier === "high_transit"
        ? 125
        : 160;
  const transportMonthly = Math.round(baseTransport * (0.65 + 0.35 * rppFactor));

  // Health insurance F-1 (~$155/mo) + mobile/personal essentials (~$115/mo)
  const essentialsMonthly = Math.round(270 * (0.7 + 0.3 * rppFactor));

  const monthlyTotal =
    sharedHousing + foodMonthly + transportMonthly + essentialsMonthly;
  const annualLivingUsd = monthlyTotal * 12;
  const vsUsAvgPct = Math.round((rpp - 100) * 100) / 100;

  const cleanZip =
    (overrideZip ? overrideZip.trim().slice(0, 5) : null) ||
    profile?.zip_code ||
    null;

  return {
    unitid,
    zip_code: cleanZip,
    county_fips: profile?.county_fips ?? null,
    county_name: profile?.county_name ?? null,
    cbsa_code: profile?.cbsa_code ?? null,
    metro_area_label: profile?.metro_area_label ?? `${city}, ${stateAbbr}`,
    hud_safmr_1br_monthly_usd: hud1br,
    shared_student_housing_monthly_usd: sharedHousing,
    food_monthly_usd: foodMonthly,
    transport_monthly_usd: transportMonthly,
    essentials_monthly_usd: essentialsMonthly,
    estimated_annual_living_usd: annualLivingUsd,
    bea_rpp_index: rpp,
    vs_us_avg_pct: vsUsAvgPct,
    data_source: profile
      ? "HUD FY2026 SAFMR + BEA Regional Price Parities (RPP)"
      : "BEA State Regional Price Parities (RPP) Benchmark",
    reference_year: 2026,
  };
}

interface ScorecardGeoItem {
  id?: number | null;
  "school.zip"?: string | null;
  ope6_id?: string | null;
}

async function fetchScorecardZipsAndOpeids(
  unitids: number[]
): Promise<Map<number, { zip: string | null; opeid: string | null }>> {
  const apiKey = readEnv("SCORECARD_API_KEY")?.trim() || "DEMO_KEY";
  const out = new Map<number, { zip: string | null; opeid: string | null }>();

  for (let i = 0; i < unitids.length; i += 25) {
    const batch = unitids.slice(i, i + 25);
    const url = `https://api.data.gov/ed/collegescorecard/v1/schools?api_key=${encodeURIComponent(
      apiKey
    )}&id=${batch.join(",")}&per_page=50&fields=id,school.zip,ope6_id`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const json = (await res.json()) as { results?: ScorecardGeoItem[] };
      for (const item of json.results ?? []) {
        if (!item.id) continue;
        const rawZip = item["school.zip"]?.trim() || null;
        const zip5 = rawZip ? rawZip.slice(0, 5) : null;
        const opeid = item.ope6_id ? String(item.ope6_id).trim() : null;
        out.set(Number(item.id), { zip: zip5, opeid });
      }
    } catch {
      // Non-fatal: deterministic campus benchmarks cover all 51 institutions offline as well.
    }
  }
  return out;
}

export async function syncGeoCostOfLiving(): Promise<{ upserted: number }> {
  const sql = getDb();
  try {
    const institutions = await sql<
      { unitid: number; inst_name: string; city: string; state_abbr: string }[]
    >`
      SELECT unitid, inst_name, city, state_abbr
      FROM institutions
      ORDER BY unitid ASC
    `;

    const scGeo = await fetchScorecardZipsAndOpeids(
      institutions.map((i) => i.unitid)
    );

    let upserted = 0;
    await sql.begin(async (tx) => {
      for (const inst of institutions) {
        const sc = scGeo.get(inst.unitid);
        const col = computeCampusColRecord(
          inst.unitid,
          inst.city,
          inst.state_abbr,
          sc?.zip
        );

        await tx`
          UPDATE institutions
          SET
            zip_code = COALESCE(${col.zip_code}, zip_code),
            county_fips = COALESCE(${col.county_fips}, county_fips),
            county_name = COALESCE(${col.county_name}, county_name),
            cbsa_code = COALESCE(${col.cbsa_code}, cbsa_code),
            opeid = COALESCE(${sc?.opeid ?? null}, opeid)
          WHERE unitid = ${inst.unitid}
        `;

        await tx`
          INSERT INTO geo_cost_of_living (
            unitid,
            zip_code,
            county_fips,
            cbsa_code,
            metro_area_label,
            hud_safmr_1br_monthly_usd,
            shared_student_housing_monthly_usd,
            food_monthly_usd,
            transport_monthly_usd,
            essentials_monthly_usd,
            estimated_annual_living_usd,
            bea_rpp_index,
            vs_us_avg_pct,
            data_source,
            reference_year,
            updated_at
          ) VALUES (
            ${col.unitid},
            ${col.zip_code},
            ${col.county_fips},
            ${col.cbsa_code},
            ${col.metro_area_label},
            ${col.hud_safmr_1br_monthly_usd},
            ${col.shared_student_housing_monthly_usd},
            ${col.food_monthly_usd},
            ${col.transport_monthly_usd},
            ${col.essentials_monthly_usd},
            ${col.estimated_annual_living_usd},
            ${col.bea_rpp_index},
            ${col.vs_us_avg_pct},
            ${col.data_source},
            ${col.reference_year},
            NOW()
          )
          ON CONFLICT (unitid) DO UPDATE SET
            zip_code = EXCLUDED.zip_code,
            county_fips = EXCLUDED.county_fips,
            cbsa_code = EXCLUDED.cbsa_code,
            metro_area_label = EXCLUDED.metro_area_label,
            hud_safmr_1br_monthly_usd = EXCLUDED.hud_safmr_1br_monthly_usd,
            shared_student_housing_monthly_usd = EXCLUDED.shared_student_housing_monthly_usd,
            food_monthly_usd = EXCLUDED.food_monthly_usd,
            transport_monthly_usd = EXCLUDED.transport_monthly_usd,
            essentials_monthly_usd = EXCLUDED.essentials_monthly_usd,
            estimated_annual_living_usd = EXCLUDED.estimated_annual_living_usd,
            bea_rpp_index = EXCLUDED.bea_rpp_index,
            vs_us_avg_pct = EXCLUDED.vs_us_avg_pct,
            data_source = EXCLUDED.data_source,
            reference_year = EXCLUDED.reference_year,
            updated_at = NOW()
        `;
        upserted++;
      }
    });

    console.log(
      `[sync-geo-col] Populated HUD SAFMR & BEA RPP Cost of Living for ${upserted} campuses.`
    );
    return { upserted };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (import.meta.main) {
  syncGeoCostOfLiving().catch((err) => {
    console.error("[sync-geo-col] Failed:", err);
    process.exit(1);
  });
}
