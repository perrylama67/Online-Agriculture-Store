import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api.js";

const fieldClassName =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500";

function NepalAddressFields({
  value,
  onChange,
  errors = {},
  idPrefix,
  required = true,
}) {
  const [provinces, setProvinces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    fetch(`${API_BASE_URL}/api/addresses/nepal`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.message || "Unable to load Nepal address options.");
        }
        return data.provinces;
      })
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("Nepal address options are unavailable.");
        }
        if (active) {
          setProvinces(data);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(error.message || "Unable to load Nepal address options.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedProvince = provinces.find((item) => item.name === value.province);
  const districts = selectedProvince?.districts || [];
  const selectedDistrict = districts.find((item) => item.name === value.district);
  const municipalities = selectedDistrict?.municipalities || [];
  const selectedMunicipality = municipalities.find(
    (item) => item.name === value.municipality
  );
  const wardCount = selectedMunicipality?.wardCount || 0;

  const updateSelection = (field, selection) => {
    if (field === "province") {
      onChange({
        province: selection,
        district: "",
        municipality: "",
        ward_number: "",
      });
    } else if (field === "district") {
      onChange({
        ...value,
        district: selection,
        municipality: "",
        ward_number: "",
      });
    } else if (field === "municipality") {
      onChange({ ...value, municipality: selection, ward_number: "" });
    } else {
      onChange({ ...value, ward_number: selection });
    }
  };

  const renderError = (field) =>
    errors[field] ? (
      <p role="alert" className="mt-1 text-sm text-red-600">
        {errors[field]}
      </p>
    ) : null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {loadError && (
        <p role="alert" className="sm:col-span-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {loadError}
        </p>
      )}
      <label className="block text-sm font-semibold text-gray-700">
        Province{required ? " *" : ""}
        <select
          id={`${idPrefix}-province`}
          required={required}
          value={value.province}
          onChange={(event) => updateSelection("province", event.target.value)}
          disabled={loading || Boolean(loadError)}
          aria-invalid={Boolean(errors.province)}
          className={fieldClassName}
        >
          <option value="">{loading ? "Loading provinces..." : "Select province"}</option>
          {provinces.map((province) => (
            <option key={province.id} value={province.name}>
              {province.name}
            </option>
          ))}
        </select>
        {renderError("province")}
      </label>

      <label className="block text-sm font-semibold text-gray-700">
        District{required ? " *" : ""}
        <select
          id={`${idPrefix}-district`}
          required={required}
          value={value.district}
          onChange={(event) => updateSelection("district", event.target.value)}
          disabled={!selectedProvince}
          aria-invalid={Boolean(errors.district)}
          className={fieldClassName}
        >
          <option value="">Select district</option>
          {districts.map((district) => (
            <option key={district.id} value={district.name}>
              {district.name}
            </option>
          ))}
        </select>
        {renderError("district")}
      </label>

      <label className="block text-sm font-semibold text-gray-700">
        Municipality / Rural Municipality{required ? " *" : ""}
        <select
          id={`${idPrefix}-municipality`}
          required={required}
          value={value.municipality}
          onChange={(event) => updateSelection("municipality", event.target.value)}
          disabled={!selectedDistrict}
          aria-invalid={Boolean(errors.municipality)}
          className={fieldClassName}
        >
          <option value="">Select municipality</option>
          {municipalities.map((municipality) => (
            <option key={municipality.id} value={municipality.name}>
              {municipality.name} ({municipality.type})
            </option>
          ))}
        </select>
        {renderError("municipality")}
      </label>

      <label className="block text-sm font-semibold text-gray-700">
        Ward Number{required ? " *" : ""}
        <select
          id={`${idPrefix}-ward-number`}
          required={required}
          value={value.ward_number}
          onChange={(event) => updateSelection("ward_number", event.target.value)}
          disabled={!selectedMunicipality}
          aria-invalid={Boolean(errors.ward_number)}
          className={fieldClassName}
        >
          <option value="">Select ward</option>
          {Array.from({ length: wardCount }, (_, index) => index + 1).map((ward) => (
            <option key={ward} value={String(ward)}>
              {ward}
            </option>
          ))}
        </select>
        {renderError("ward_number")}
      </label>
    </div>
  );
}

export default NepalAddressFields;
