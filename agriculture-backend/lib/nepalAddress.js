import { readFileSync } from "node:fs";

export const nepalAddressData = JSON.parse(
    readFileSync(new URL("../data/nepal-addresses.json", import.meta.url), "utf8")
);

export function resolveNepalAddress({ province, district, municipality, ward_number } = {}) {
    if (
        typeof province !== "string" ||
        typeof district !== "string" ||
        typeof municipality !== "string"
    ) {
        return null;
    }

    const wardText = String(ward_number ?? "").trim();
    if (!/^[1-9]\d*$/.test(wardText)) {
        return null;
    }

    const selectedProvince = nepalAddressData.provinces.find(
        (option) => option.name === province.trim()
    );
    const selectedDistrict = selectedProvince?.districts.find(
        (option) => option.name === district.trim()
    );
    const selectedMunicipality = selectedDistrict?.municipalities.find(
        (option) => option.name === municipality.trim()
    );
    const wardNumber = Number(wardText);

    if (
        !selectedProvince ||
        !selectedDistrict ||
        !selectedMunicipality ||
        !Number.isSafeInteger(wardNumber) ||
        wardNumber > selectedMunicipality.wardCount
    ) {
        return null;
    }

    return {
        province: selectedProvince.name,
        district: selectedDistrict.name,
        municipality: selectedMunicipality,
        wardNumber
    };
}

export function formatNepalAddress(addressLine, selection) {
    const municipalityName = selection.municipality.name;
    const municipalityType = selection.municipality.type;
    const municipalityLabel = municipalityName.toLowerCase().endsWith(
        municipalityType.toLowerCase()
    )
        ? municipalityName
        : `${municipalityName} ${municipalityType}`;

    return [
        typeof addressLine === "string" ? addressLine.trim() : "",
        `Ward ${selection.wardNumber}`,
        municipalityLabel,
        selection.district,
        selection.province
    ].filter(Boolean).join(", ");
}
