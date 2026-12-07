import React from "react";
import {
  INDIAN_STATES,
  DEFAULT_DISTRICTS_BY_STATE,
  formatTitleCase,
} from "../utils/deliveryZones";

const DeliveryLocationFallback = ({
  idPrefix = "delivery-fallback",
  states = INDIAN_STATES,
  districtsByState = null,
  selectedState = "",
  selectedDistrict = "",
  onStateChange,
  onDistrictChange,
  onSubmit,
  loading = false,
  promptText = "Select your State & District:",
}) => {
  const stateList = Array.isArray(states) && states.length > 0 ? states : INDIAN_STATES;
  const districtOptions =
    (selectedState &&
      (districtsByState?.[selectedState] || DEFAULT_DISTRICTS_BY_STATE[selectedState])) ||
    [];

  return (
    <div className="delivery-fallback-box">
      <p className="delivery-fallback-title">{promptText}</p>
      <div className="delivery-fallback-fields">
        <div className="delivery-fallback-field">
          <label htmlFor={`${idPrefix}-state`} className="sr-only">
            Select delivery state
          </label>
          <select
            id={`${idPrefix}-state`}
            aria-label="Select delivery state"
            value={selectedState}
            onChange={(e) => {
              onStateChange?.(e.target.value);
              onDistrictChange?.("");
            }}
          >
            <option value="">-- Select State / UT --</option>
            {stateList.map((st) => (
              <option key={st} value={st}>
                {formatTitleCase(st)}
              </option>
            ))}
          </select>
        </div>

        {districtOptions.length > 0 && (
          <div className="delivery-fallback-field">
            <label htmlFor={`${idPrefix}-district`} className="sr-only">
              Select delivery district
            </label>
            <select
              id={`${idPrefix}-district`}
              aria-label="Select delivery district"
              value={selectedDistrict}
              onChange={(e) => onDistrictChange?.(e.target.value)}
            >
              <option value="">-- Optional District --</option>
              {districtOptions.map((dist) => (
                <option key={dist} value={dist}>
                  {formatTitleCase(dist)}
                </option>
              ))}
            </select>
          </div>
        )}

        {onSubmit && (
          <button
            type="button"
            className="pincode-check-btn delivery-fallback-btn"
            onClick={onSubmit}
            disabled={loading || !selectedState}
          >
            {loading ? "Checking..." : "Check State"}
          </button>
        )}
      </div>
    </div>
  );
};

export default DeliveryLocationFallback;
