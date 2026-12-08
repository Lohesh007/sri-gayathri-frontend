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

export const INDIAN_STATES = [
  "ANDAMAN AND NICOBAR ISLANDS",
  "ANDHRA PRADESH",
  "ARUNACHAL PRADESH",
  "ASSAM",
  "BIHAR",
  "CHANDIGARH",
  "CHHATTISGARH",
  "DELHI",
  "GOA",
  "GUJARAT",
  "HARYANA",
  "HIMACHAL PRADESH",
  "JAMMU AND KASHMIR",
  "JHARKHAND",
  "KARNATAKA",
  "KERALA",
  "LADAKH",
  "LAKSHADWEEP",
  "MADHYA PRADESH",
  "MAHARASHTRA",
  "MANIPUR",
  "MEGHALAYA",
  "MIZORAM",
  "NAGALAND",
  "ODISHA",
  "PUDUCHERRY",
  "PUNJAB",
  "RAJASTHAN",
  "SIKKIM",
  "TAMIL NADU",
  "TELANGANA",
  "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU",
  "TRIPURA",
  "UTTAR PRADESH",
  "UTTARAKHAND",
  "WEST BENGAL",
];

export const DEFAULT_DISTRICTS_BY_STATE = {
  "TAMIL NADU": [
    "CHENNAI",
    "COIMBATORE",
    "CUDDALORE",
    "DINDIGUL",
    "ERODE",
    "KANCHIPURAM",
    "KANNIYAKUMARI",
    "MADURAI",
    "MAYILADUTHURAI",
    "NAGAPATTINAM",
    "SALEM",
    "THANJAVUR",
    "THIRUVARUR",
    "THOOTHUKUDI",
    "TIRUCHIRAPPALLI",
    "TIRUNELVELI",
    "VELLORE",
  ],
  PUDUCHERRY: ["KARAIKAL", "MAHE", "PUDUCHERRY", "YANAM"],
};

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
  return DEFAULT_DISTRICTS_BY_STATE[state] || [];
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
