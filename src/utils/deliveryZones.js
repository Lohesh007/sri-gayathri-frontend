export const STORE_DISPATCH_PINCODE = "611111";
export const STORE_ORIGIN_TEXT = "Velankanni, Nagapattinam, Tamil Nadu (PIN 611111)";
export const ESTIMATED_DELIVERY_DISCLAIMER =
  "Delivery timeframes are estimates only, not guaranteed delivery dates.";

export const DELIVERY_ZONE_GUIDES = [
  {
    zone: "nagapattinam_nearby",
    zoneName: "Nagapattinam & nearby districts",
    label: "3–5 days",
  },
  {
    zone: "tamil_nadu",
    zoneName: "Rest of Tamil Nadu",
    label: "5–7 days",
  },
  {
    zone: "nearby_states",
    zoneName: "Nearby states",
    label: "6–8 days",
  },
  {
    zone: "other_states",
    zoneName: "Other Indian states",
    label: "8–12 days",
  },
  {
    zone: "remote",
    zoneName: "Remote locations",
    label: "11–15 days",
  },
];

// Complete authoritative list of all 36 Indian States & Union Territories and their normalized districts
// (sourced directly from backend india-pincode@2.5.9 so all-India district selection works even before API fetch)
export const ALL_INDIA_DISTRICTS_BY_STATE = {
  "ANDAMAN AND NICOBAR ISLANDS": ["NICOBARS", "NORTH AND MIDDLE ANDAMAN", "SOUTH ANDAMANS"],
  "ANDHRA PRADESH": [
    "ALLURI SITHARAMA RAJU", "ANAKAPALLI", "ANANTAPUR", "ANNAMAYYA", "BAPATLA", "CHITTOOR",
    "EAST GODAVARI", "ELURU", "GUNTUR", "KAKINADA", "KONASEEMA", "KRISHNA", "KURNOOL",
    "NANDYAL", "NTR", "PALNADU", "PARVATHIPURAM MANYAM", "PRAKASAM", "SPSR NELLORE",
    "SRI SATHYA SAI", "SRIKAKULAM", "TIRUPATI", "VISAKHAPATANAM", "VIZIANAGARAM",
    "WEST GODAVARI", "Y.S.R.",
  ],
  "ARUNACHAL PRADESH": [
    "ANJAW", "CHANGLANG", "DIBANG VALLEY", "EAST KAMENG", "EAST SIANG", "KAMLE",
    "KRA DAADI", "KURUNG KUMEY", "LEPARADA", "LOHIT", "LONGDING", "LOWER DIBANG VALLEY",
    "LOWER SIANG", "LOWER SUBANSIRI", "NAMSAI", "PAKKE KESSANG", "PAPUM PARE", "SHI YOMI",
    "SIANG", "TAWANG", "TIRAP", "UPPER SIANG", "UPPER SUBANSIRI", "WEST KAMENG", "WEST SIANG",
  ],
  "ASSAM": [
    "BAJALI", "BAKSA", "BARPETA", "BISWANATH", "BONGAIGAON", "CACHAR", "CHARAIDEO",
    "CHIRANG", "DARRANG", "DHEMAJI", "DHUBRI", "DIBRUGARH", "DIMA HASAO", "GOALPARA",
    "GOLAGHAT", "HAILAKANDI", "HOJAI", "JORHAT", "KAMRUP", "KAMRUP METRO", "KARBI ANGLONG",
    "KARIMGANJ", "KOKRAJHAR", "LAKHIMPUR", "MAJULI", "MARIGAON", "NAGAON", "NALBARI",
    "SIVASAGAR", "SONITPUR", "SOUTH SALMARA MANCACHAR", "TINSUKIA", "UDALGURI", "WEST KARBI ANGLONG",
  ],
  "BIHAR": [
    "ARARIA", "ARWAL", "AURANGABAD", "BANKA", "BEGUSARAI", "BHAGALPUR", "BHOJPUR", "BUXAR",
    "DARBHANGA", "GAYA", "GOPALGANJ", "JAMUI", "JEHANABAD", "KAIMUR (BHABUA)", "KATIHAR",
    "KHAGARIA", "KISHANGANJ", "LAKHISARAI", "MADHEPURA", "MADHUBANI", "MUNGER", "MUZAFFARPUR",
    "NALANDA", "NAWADA", "PASHCHIM CHAMPARAN", "PATNA", "PURBI CHAMPARAN", "PURNIA", "ROHTAS",
    "SAHARSA", "SAMASTIPUR", "SARAN", "SHEIKHPURA", "SHEOHAR", "SITAMARHI", "SIWAN",
    "SUPAUL", "VAISHALI",
  ],
  "CHANDIGARH": ["CHANDIGARH"],
  "CHHATTISGARH": [
    "BALOD", "BALODA BAZAR", "BALRAMPUR", "BASTAR", "BEMETARA", "BIJAPUR", "BILASPUR",
    "DANTEWADA", "DHAMTARI", "DURG", "GARIYABAND", "GAURELLA PENDRA MARWAHI", "JANJGIR CHAMPA",
    "JASHPUR", "KABIRDHAM", "KANKER", "KONDAGAON", "KORBA", "KOREA", "MAHASAMUND", "MUNGELI",
    "NARAYANPUR", "RAIGARH", "RAIPUR", "RAJNANDGAON", "SUKMA", "SURAJPUR", "SURGUJA",
  ],
  "DELHI": [
    "CENTRAL", "EAST", "NEW DELHI", "NORTH", "NORTH EAST", "NORTH WEST",
    "SHAHDARA", "SOUTH", "SOUTH EAST", "SOUTH WEST", "WEST",
  ],
  "GOA": ["NORTH GOA", "SOUTH GOA"],
  "GUJARAT": [
    "AHMADABAD", "AMRELI", "ANAND", "ARVALLI", "BANAS KANTHA", "BHARUCH", "BHAVNAGAR",
    "BOTAD", "CHHOTAUDEPUR", "DANG", "DEVBHUMI DWARKA", "DOHAD", "GANDHINAGAR",
    "GIR SOMNATH", "JAMNAGAR", "JUNAGADH", "KACHCHH", "KHEDA", "MAHESANA", "MAHISAGAR",
    "MORBI", "NARMADA", "NAVSARI", "PANCH MAHALS", "PATAN", "PORBANDAR", "RAJKOT",
    "SABAR KANTHA", "SURAT", "SURENDRANAGAR", "TAPI", "VADODARA", "VALSAD",
  ],
  "HARYANA": [
    "AMBALA", "BHIWANI", "CHARKI DADRI", "FARIDABAD", "FATEHABAD", "GURUGRAM", "HISAR",
    "JHAJJAR", "JIND", "KAITHAL", "KARNAL", "KURUKSHETRA", "MAHENDRAGARH", "NUH", "PALWAL",
    "PANCHKULA", "PANIPAT", "REWARI", "ROHTAK", "SIRSA", "SONIPAT", "YAMUNANAGAR",
  ],
  "HIMACHAL PRADESH": [
    "BILASPUR", "CHAMBA", "HAMIRPUR", "KANGRA", "KINNAUR", "KULLU",
    "LAHUL AND SPITI", "MANDI", "SHIMLA", "SIRMAUR", "SOLAN", "UNA",
  ],
  "JAMMU AND KASHMIR": [
    "ANANTNAG", "BANDIPORA", "BARAMULLA", "BUDGAM", "DODA", "GANDERBAL", "JAMMU",
    "KATHUA", "KISHTWAR", "KULGAM", "KUPWARA", "POONCH", "PULWAMA", "RAJOURI",
    "RAMBAN", "REASI", "SAMBA", "SHOPIAN", "SRINAGAR", "UDHAMPUR",
  ],
  "JHARKHAND": [
    "BOKARO", "CHATRA", "DEOGHAR", "DHANBAD", "DUMKA", "EAST SINGHBUM", "GARHWA",
    "GIRIDIH", "GODDA", "GUMLA", "HAZARIBAGH", "JAMTARA", "KHUNTI", "KODERMA",
    "LATEHAR", "LOHARDAGA", "PAKUR", "PALAMU", "RAMGARH", "RANCHI", "SAHEBGANJ",
    "SARAIKELA KHARSAWAN", "SIMDEGA", "WEST SINGHBHUM",
  ],
  "KARNATAKA": [
    "BAGALKOT", "BALLARI", "BELAGAVI", "BENGALURU RURAL", "BENGALURU URBAN", "BIDAR",
    "CHAMARAJANAGARA", "CHIKKABALLAPURA", "CHIKKAMAGALURU", "CHITRADURGA", "DAKSHINA KANNADA",
    "DAVANGERE", "DHARWAD", "GADAG", "HASSAN", "HAVERI", "KALABURAGI", "KODAGU", "KOLAR",
    "KOPPAL", "MANDYA", "MYSURU", "RAICHUR", "RAMANAGARA", "SHIVAMOGGA", "TUMAKURU", "UDUPI",
    "UTTARA KANNADA", "VIJAYAPURA", "VIJAYNAGAR", "YADGIR",
  ],
  "KERALA": [
    "ALAPPUZHA", "ERNAKULAM", "IDUKKI", "KANNUR", "KASARAGOD", "KOLLAM", "KOTTAYAM",
    "KOZHIKODE", "MALAPPURAM", "PALAKKAD", "PATHANAMTHITTA", "THIRUVANANTHAPURAM",
    "THRISSUR", "WAYANAD",
  ],
  "LADAKH": ["KARGIL", "LEH LADAKH"],
  "LAKSHADWEEP": ["LAKSHADWEEP DISTRICT"],
  "MADHYA PRADESH": [
    "AGAR MALWA", "ALIRAJPUR", "ANUPPUR", "ASHOKNAGAR", "BALAGHAT", "BARWANI", "BETUL",
    "BHIND", "BHOPAL", "BURHANPUR", "CHHATARPUR", "CHHINDWARA", "DAMOH", "DATIA", "DEWAS",
    "DHAR", "DINDORI", "EAST NIMAR", "GUNA", "GWALIOR", "HARDA", "HOSHANGABAD", "INDORE",
    "JABALPUR", "JHABUA", "KATNI", "KHARGONE", "MANDLA", "MANDSAUR", "MORENA", "NARSINGHPUR",
    "NEEMUCH", "NIWARI", "PANNA", "RAISEN", "RAJGARH", "RATLAM", "REWA", "SAGAR", "SATNA",
    "SEHORE", "SEONI", "SHAHDOL", "SHAJAPUR", "SHEOPUR", "SHIVPURI", "SIDHI", "SINGRAULI",
    "TIKAMGARH", "UJJAIN", "UMARIA", "VIDISHA",
  ],
  "MAHARASHTRA": [
    "AHMEDNAGAR", "AKOLA", "AMRAVATI", "AURANGABAD", "BEED", "BHANDARA", "BULDHANA",
    "CHANDRAPUR", "DHULE", "GADCHIROLI", "GONDIA", "HINGOLI", "JALGAON", "JALNA", "KOLHAPUR",
    "LATUR", "MUMBAI", "MUMBAI SUBURBAN", "NAGPUR", "NANDED", "NANDURBAR", "NASHIK",
    "OSMANABAD", "PALGHAR", "PARBHANI", "PUNE", "RAIGAD", "RATNAGIRI", "SANGLI", "SATARA",
    "SINDHUDURG", "SOLAPUR", "THANE", "WARDHA", "WASHIM", "YAVATMAL",
  ],
  "MANIPUR": [
    "BISHNUPUR", "CHANDEL", "CHURACHANDPUR", "IMPHAL EAST", "IMPHAL WEST", "JIRIBAM",
    "KAKCHING", "KAMJONG", "KANGPOKPI", "NONEY", "PHERZAWL", "SENAPATI", "TAMENGLONG",
    "TENGNOUPAL", "THOUBAL", "UKHRUL",
  ],
  "MEGHALAYA": [
    "EAST GARO HILLS", "EAST JAINTIA HILLS", "EAST KHASI HILLS", "NORTH GARO HILLS",
    "RI BHOI", "SOUTH GARO HILLS", "SOUTH WEST GARO HILLS", "SOUTH WEST KHASI HILLS",
    "WEST GARO HILLS", "WEST JAINTIA HILLS", "WEST KHASI HILLS",
  ],
  "MIZORAM": [
    "AIZAWL", "CHAMPHAI", "HNAHTHIAL", "KHAWZAWL", "KOLASIB", "LAWNGTLAI", "LUNGLEI",
    "MAMIT", "SAIHA", "SAITUAL", "SERCHHIP",
  ],
  "NAGALAND": [
    "DIMAPUR", "KIPHIRE", "KOHIMA", "LONGLENG", "MOKOKCHUNG", "MON", "NOKLAK", "PEREN",
    "PHEK", "TUENSANG", "WOKHA", "ZUNHEBOTO",
  ],
  "ODISHA": [
    "ANUGUL", "BALANGIR", "BALESHWAR", "BARGARH", "BHADRAK", "BOUDH", "CUTTACK", "DEOGARH",
    "DHENKANAL", "GAJAPATI", "GANJAM", "JAGATSINGHAPUR", "JAJAPUR", "JHARSUGUDA", "KALAHANDI",
    "KANDHAMAL", "KENDRAPARA", "KENDUJHAR", "KHORDHA", "KORAPUT", "MALKANGIRI", "MAYURBHANJ",
    "NABARANGPUR", "NAYAGARH", "NUAPADA", "PURI", "RAYAGADA", "SAMBALPUR", "SONEPUR", "SUNDARGARH",
  ],
  "PUDUCHERRY": ["KARAIKAL", "MAHE", "PUDUCHERRY", "YANAM"],
  "PUNJAB": [
    "AMRITSAR", "BARNALA", "BATHINDA", "FARIDKOT", "FATEHGARH SAHIB", "FAZILKA", "FIROZEPUR",
    "GURDASPUR", "HOSHIARPUR", "JALANDHAR", "KAPURTHALA", "LUDHIANA", "MALERKOTLA", "MANSA",
    "MOGA", "PATHANKOT", "PATIALA", "RUPNAGAR", "S.A.S NAGAR", "SANGRUR",
    "SHAHID BHAGAT SINGH NAGAR", "SRI MUKTSAR SAHIB", "TARN TARAN",
  ],
  "RAJASTHAN": [
    "AJMER", "ALWAR", "BANSWARA", "BARAN", "BARMER", "BHARATPUR", "BHILWARA", "BIKANER",
    "BUNDI", "CHITTORGARH", "CHURU", "DAUSA", "DHOLPUR", "DUNGARPUR", "GANGANAGAR",
    "HANUMANGARH", "JAIPUR", "JAISALMER", "JALORE", "JHALAWAR", "JHUNJHUNU", "JODHPUR",
    "KARAULI", "KOTA", "NAGAUR", "PALI", "PRATAPGARH", "RAJSAMAND", "SAWAI MADHOPUR",
    "SIKAR", "SIROHI", "TONK", "UDAIPUR",
  ],
  "SIKKIM": ["EAST DISTRICT", "NORTH DISTRICT", "PAKYONG", "SORENG", "SOUTH DISTRICT", "WEST DISTRICT"],
  "TAMIL NADU": [
    "ARIYALUR", "CHENGALPATTU", "CHENNAI", "COIMBATORE", "CUDDALORE", "DHARMAPURI",
    "DINDIGUL", "ERODE", "KALLAKURICHI", "KANCHIPURAM", "KANNIYAKUMARI", "KARUR",
    "KRISHNAGIRI", "MADURAI", "MAYILADUTHURAI", "NAGAPATTINAM", "NAMAKKAL", "PERAMBALUR",
    "PUDUKKOTTAI", "RAMANATHAPURAM", "RANIPET", "SALEM", "SIVAGANGA", "TENKASI", "THANJAVUR",
    "THE NILGIRIS", "THENI", "THIRUVALLUR", "THIRUVARUR", "THOOTHUKUDI", "TIRUCHIRAPPALLI",
    "TIRUNELVELI", "TIRUPATHUR", "TIRUPPUR", "TIRUVANNAMALAI", "VELLORE", "VILLUPURAM", "VIRUDHUNAGAR",
  ],
  "TELANGANA": [
    "ADILABAD", "BHADRADRI KOTHAGUDEM", "HANUMAKONDA", "HYDERABAD", "JAGITIAL", "JANGOAN",
    "JAYASHANKAR BHUPALAPALLY", "JOGULAMBA GADWAL", "KAMAREDDY", "KARIMNAGAR", "KHAMMAM",
    "KUMURAM BHEEM ASIFABAD", "MAHABUBABAD", "MAHABUBNAGAR", "MANCHERIAL", "MEDAK",
    "MEDCHAL MALKAJGIRI", "MULUGU", "NAGARKURNOOL", "NALGONDA", "NARAYANPET", "NIRMAL",
    "NIZAMABAD", "PEDDAPALLI", "RAJANNA SIRCILLA", "RANGA REDDY", "SANGAREDDY", "SIDDIPET",
    "SURYAPET", "VIKARABAD", "WANAPARTHY", "WARANGAL", "YADADRI BHUVANAGIRI",
  ],
  "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU": ["DADRA AND NAGAR HAVELI", "DAMAN", "DIU"],
  "TRIPURA": [
    "DHALAI", "GOMATI", "KHOWAI", "NORTH TRIPURA", "SEPAHIJALA",
    "SOUTH TRIPURA", "UNAKOTI", "WEST TRIPURA",
  ],
  "UTTAR PRADESH": [
    "AGRA", "ALIGARH", "AMBEDKAR NAGAR", "AMETHI", "AMROHA", "AURAIYA", "AYODHYA",
    "AZAMGARH", "BAGHPAT", "BAHRAICH", "BALLIA", "BALRAMPUR", "BANDA", "BARABANKI",
    "BAREILLY", "BASTI", "BHADOHI", "BIJNOR", "BUDAUN", "BULANDSHAHR", "CHANDAULI",
    "CHITRAKOOT", "DEORIA", "ETAH", "ETAWAH", "FARRUKHABAD", "FATEHPUR", "FIROZABAD",
    "GAUTAM BUDDHA NAGAR", "GHAZIABAD", "GHAZIPUR", "GONDA", "GORAKHPUR", "HAMIRPUR",
    "HAPUR", "HARDOI", "HATHRAS", "JALAUN", "JAUNPUR", "JHANSI", "KANNAUJ",
    "KANPUR DEHAT", "KANPUR NAGAR", "KASGANJ", "KAUSHAMBI", "KHERI", "KUSHI NAGAR",
    "LALITPUR", "LUCKNOW", "MAHARAJGANJ", "MAHOBA", "MAINPURI", "MATHURA", "MAU",
    "MEERUT", "MIRZAPUR", "MORADABAD", "MUZAFFARNAGAR", "PILIBHIT", "PRATAPGARH",
    "PRAYAGRAJ", "RAE BARELI", "RAMPUR", "SAHARANPUR", "SAMBHAL", "SANT KABEER NAGAR",
    "SHAHJAHANPUR", "SHAMLI", "SHRAVASTI", "SIDDHARTH NAGAR", "SITAPUR", "SONBHADRA",
    "SULTANPUR", "UNNAO", "VARANASI",
  ],
  "UTTARAKHAND": [
    "ALMORA", "BAGESHWAR", "CHAMOLI", "CHAMPAWAT", "DEHRADUN", "HARIDWAR", "NAINITAL",
    "PAURI GARHWAL", "PITHORAGARH", "RUDRA PRAYAG", "TEHRI GARHWAL", "UDAM SINGH NAGAR",
    "UTTAR KASHI",
  ],
  "WEST BENGAL": [
    "24 PARAGANAS NORTH", "24 PARAGANAS SOUTH", "ALIPURDUAR", "BANKURA", "BIRBHUM",
    "COOCHBEHAR", "DARJEELING", "DINAJPUR DAKSHIN", "DINAJPUR UTTAR", "HOOGHLY", "HOWRAH",
    "JALPAIGURI", "JHARGRAM", "KALIMPONG", "KOLKATA", "MALDAH", "MEDINIPUR EAST",
    "MEDINIPUR WEST", "MURSHIDABAD", "NADIA", "PASCHIM BARDHAMAN", "PURBA BARDHAMAN", "PURULIA",
  ],
};

export const INDIAN_STATES = Object.keys(ALL_INDIA_DISTRICTS_BY_STATE);

export const DEFAULT_DISTRICTS_BY_STATE = ALL_INDIA_DISTRICTS_BY_STATE;

export const formatTitleCase = (value) => {
  if (!value || typeof value !== "string") return "";
  return value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (word === "and" || word === "of" || word === "the") return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ")
    .replace(/^(and|of|the)\b/i, (m) => m.charAt(0).toUpperCase() + m.slice(1));
};

export const formatDeliveryEstimateSummary = (estimate) => {
  if (!estimate || typeof estimate !== "object") {
    return { label: "", zoneName: "", locationText: "", detailText: "" };
  }
  const label = typeof estimate.label === "string" ? estimate.label.trim() : "";
  const zoneName = typeof estimate.zoneName === "string" ? estimate.zoneName.trim() : "";
  const districtText = formatTitleCase(estimate.district || "");
  const stateText = formatTitleCase(estimate.state || "");
  const locationText = [districtText, stateText].filter(Boolean).join(", ");
  const metaParts = [locationText, zoneName].filter(Boolean);
  const detailText = label
    ? `${label}${metaParts.length > 0 ? ` (${metaParts.join(" · ")})` : ""}`
    : "";

  return { label, zoneName, locationText, detailText };
};

export const getDistrictOptionsForState = (state, districtsByState = null) => {
  if (!state) return [];
  const catalogList = districtsByState?.[state];
  if (Array.isArray(catalogList) && catalogList.length > 0) {
    return catalogList;
  }
  return ALL_INDIA_DISTRICTS_BY_STATE[state] || [];
};

export const validateFallbackLocation = ({ state, district = "", districtsByState = null } = {}) => {
  if (!state) {
    return {
      valid: false,
      error: "Please select a valid state before checking delivery.",
    };
  }
  const cleanDistrict = String(district || "").trim();
  if (!cleanDistrict) {
    return { valid: true, error: "" };
  }
  const allowedDistricts = getDistrictOptionsForState(state, districtsByState);
  if (allowedDistricts.length > 0 && !allowedDistricts.includes(cleanDistrict)) {
    return {
      valid: false,
      error: "Selected district does not belong to the chosen state. Please choose a valid district.",
    };
  }
  return { valid: true, error: "" };
};
