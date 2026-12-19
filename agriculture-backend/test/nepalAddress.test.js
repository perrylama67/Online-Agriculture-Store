import assert from "node:assert/strict";
import test from "node:test";
import {
    formatNepalAddress,
    nepalAddressData,
    resolveNepalAddress
} from "../lib/nepalAddress.js";

const koshi = nepalAddressData.provinces.find(
    (province) => province.name === "Koshi Province"
);
const taplejung = koshi.districts.find((district) => district.name === "Taplejung");
const localLevel = taplejung.municipalities[0];

test("contains the complete Nepal address hierarchy", () => {
    const districts = nepalAddressData.provinces.flatMap(
        (province) => province.districts
    );
    const municipalities = districts.flatMap((district) => district.municipalities);

    assert.equal(nepalAddressData.provinces.length, 7);
    assert.equal(districts.length, 77);
    assert.equal(municipalities.length, 753);
    assert.equal(
        municipalities.reduce((total, municipality) => total + municipality.wardCount, 0),
        6743
    );
});

test("resolves the last valid ward and formats the complete address", () => {
    const selection = resolveNepalAddress({
        province: koshi.name,
        district: taplejung.name,
        municipality: localLevel.name,
        ward_number: String(localLevel.wardCount)
    });

    assert.ok(selection);
    assert.equal(selection.wardNumber, localLevel.wardCount);
    assert.match(
        formatNepalAddress("Main Tole", selection),
        new RegExp(`Main Tole, Ward ${localLevel.wardCount}, .*Taplejung, Koshi Province`)
    );
});

test("rejects a municipality outside the selected district and province", () => {
    const bagmati = nepalAddressData.provinces.find(
        (province) => province.name === "Bagmati Province"
    );
    const kathmandu = bagmati.districts.find(
        (district) => district.name === "Kathmandu"
    );

    assert.equal(
        resolveNepalAddress({
            province: koshi.name,
            district: kathmandu.name,
            municipality: kathmandu.municipalities[0].name,
            ward_number: "1"
        }),
        null
    );
});

test("rejects ward numbers outside the selected municipality range", () => {
    const address = {
        province: koshi.name,
        district: taplejung.name,
        municipality: localLevel.name
    };

    assert.equal(resolveNepalAddress({ ...address, ward_number: "0" }), null);
    assert.equal(
        resolveNepalAddress({
            ...address,
            ward_number: String(localLevel.wardCount + 1)
        }),
        null
    );
});
