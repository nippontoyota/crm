import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type GeoData = {
  states: {
    value: string;
    name: string;
    districts: {
      value: string;
      name: string;
      cities: {
        value: string;
        name: string;
        locations: { value: string; text: string }[];
      }[];
    }[];
  }[];
};

/** Loads the State/District/City/Location hierarchy mined from i-CROP into the Geo* tables. Safe to re-run (upserts). */
async function main() {
  const file = path.join(__dirname, "geo-data.json");
  const data: GeoData = JSON.parse(fs.readFileSync(file, "utf8"));

  for (const state of data.states) {
    const stateRow = await prisma.geoState.upsert({
      where: { icropValue: state.value },
      update: { name: state.name },
      create: { icropValue: state.value, name: state.name },
    });
    console.log(`State: ${state.name}`);

    for (const district of state.districts) {
      const districtRow = await prisma.geoDistrict.upsert({
        where: { stateId_icropValue: { stateId: stateRow.id, icropValue: district.value } },
        update: { name: district.name },
        create: { stateId: stateRow.id, icropValue: district.value, name: district.name },
      });

      for (const city of district.cities) {
        const cityRow = await prisma.geoCity.upsert({
          where: { districtId_icropValue: { districtId: districtRow.id, icropValue: city.value } },
          update: { name: city.name },
          create: { districtId: districtRow.id, icropValue: city.value, name: city.name },
        });

        for (const location of city.locations) {
          await prisma.geoLocation.upsert({
            where: { cityId_icropValue: { cityId: cityRow.id, icropValue: location.value } },
            update: { name: location.text },
            create: { cityId: cityRow.id, icropValue: location.value, name: location.text },
          });
        }
      }
      console.log(`  District: ${district.name} (${district.cities.length} cities)`);
    }
  }
  console.log("Geo seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
