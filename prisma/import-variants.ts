import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Row = {
  model: string;
  code: string;
  name: string;
  fuel: string;
  interior: string;
  extCodes?: string;
  extNames?: string;
};

const ROWS: Row[] = [
  // Fortuner
  { model: "FORTUNER", code: "FRNBI", name: "4 WD MT", fuel: "DIESEL", interior: "BLACK", extCodes: "040", extNames: "SUPER WHITE" },
  { model: "FORTUNER", code: "FRNCI", name: "4 WD MT", fuel: "DIESEL", interior: "CHAMOIS", extCodes: "089", extNames: "PLATINUM WHITE PEARL" },
  { model: "FORTUNER", code: "FRNBN", name: "4 WD AT", fuel: "DIESEL", interior: "BLACK", extCodes: "4V8", extNames: "AVANT GARDE BRONZE" },
  { model: "FORTUNER", code: "FRNCN", name: "4 WD AT", fuel: "DIESEL", interior: "CHAMOIS", extCodes: "4W9", extNames: "PHANTOM BROWN" },
  { model: "FORTUNER", code: "FRNBJ", name: "2 WD MT", fuel: "DIESEL", interior: "BLACK", extCodes: "218", extNames: "ATTITUDE BLACK MC" },
  { model: "FORTUNER", code: "FRNBK", name: "2 WD AT", fuel: "DIESEL", interior: "BLACK", extCodes: "220", extNames: "SPARKLING BLACK PEARL CS" },
  { model: "FORTUNER", code: "FRNCK", name: "2 WD AT", fuel: "DIESEL", interior: "CHAMOIS" },
  { model: "FORTUNER", code: "FRNBM", name: "2.8L 4WD AT NEO DRIVE", fuel: "DIESEL/HYBRID", interior: "BLACK" },
  { model: "FORTUNER", code: "FRN4L", name: "2.8L 4WD AT NEO DRIVE", fuel: "DIESEL/HYBRID", interior: "BLACK & MAROON", extCodes: "2PS", extNames: "PLATINUM WHITE PEARL & ATTITUDE BLACK" },
  { model: "FORTUNER", code: "FRN1L", name: "2WD LEGENDER AT", fuel: "DIESEL", interior: "BLACK & MAROON" },
  { model: "FORTUNER", code: "FRN2L", name: "4WD LEGENDER MT", fuel: "DIESEL", interior: "BLACK & MAROON" },
  { model: "FORTUNER", code: "FRN5L", name: "2WD LEGENDER AT", fuel: "DIESEL", interior: "BLACK & MAROON" },
  { model: "FORTUNER", code: "FRN3L", name: "GRS 4WD AT", fuel: "DIESEL", interior: "BLACK", extCodes: "089", extNames: "PLATINUM WHITE PEARL" },
  { model: "FORTUNER", code: "FRNB7", name: "2WD MT - Leader Edition", fuel: "DIESEL", interior: "BLACK & MAROON", extCodes: "2UE", extNames: "SUPER WHITE & BLACK" },
  { model: "FORTUNER", code: "FRNB8", name: "2WD AT - Leader Edition", fuel: "DIESEL", interior: "BLACK & MAROON", extCodes: "2PS", extNames: "PEARL WHITE & BLACK" },
  { model: "FORTUNER", code: "FRNP6", name: "(P) 2 WD AT", fuel: "PETROL", interior: "BLACK", extCodes: "218", extNames: "ATTITUDE BLACK" },

  // Rumion
  { model: "RUMION", code: "A15MA", name: "V - AT", fuel: "PETROL", interior: "BEIGE", extCodes: "ZHJ", extNames: "CAFE WHITE" },
  { model: "RUMION", code: "A15MB", name: "V - MT", fuel: "PETROL", interior: "BEIGE", extCodes: "WBE", extNames: "ENTICING SILVER" },
  { model: "RUMION", code: "A15MC", name: "G - AT", fuel: "PETROL", interior: "BEIGE", extCodes: "ZYA", extNames: "SPUNKY BLUE" },
  { model: "RUMION", code: "A15MD", name: "G - MT", fuel: "PETROL", interior: "BEIGE", extCodes: "Z7Q", extNames: "ICONIC GREY" },
  { model: "RUMION", code: "A15ME", name: "S - AT", fuel: "PETROL", interior: "BEIGE", extCodes: "ZQK", extNames: "RUSTIC BROWN" },
  { model: "RUMION", code: "A15MF", name: "S - MT", fuel: "PETROL", interior: "BEIGE" },
  { model: "RUMION", code: "A15MG", name: "E - MT", fuel: "PETROL", interior: "BEIGE" },
  { model: "RUMION", code: "A15M1", name: "S - MT", fuel: "CNG", interior: "BEIGE" },

  // Glanza (D24)
  { model: "GLANZA", code: "D24ZO", name: "V(O) AMT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5", extNames: "ZHJ - WHITE; WBE - SILVER; WBF - GREY; WBG - RED; Z1Q - BLUE; WB3 - BLUISH BLACK; WC5 - DIGITAL TEAL" },
  { model: "GLANZA", code: "D24ZP", name: "V(O) MT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24ZQ", name: "V AMT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24ZR", name: "V MT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24ZS", name: "G AMT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24ZT", name: "G MT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24ZU", name: "S AMT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3" },
  { model: "GLANZA", code: "D24ZV", name: "S MT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3" },
  { model: "GLANZA", code: "D24ZW", name: "E MT", fuel: "PETROL", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,Z1Q" },
  { model: "GLANZA", code: "D24Z5", name: "G MT CNG", fuel: "CNG", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24Z6", name: "G AMT CNG", fuel: "CNG", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3,WC5" },
  { model: "GLANZA", code: "D24Z7", name: "S MT CNG", fuel: "CNG", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3" },
  { model: "GLANZA", code: "D24Z8", name: "S AMT CNG", fuel: "CNG", interior: "2 TONE BLACK & BEIGE", extCodes: "ZHJ,WBF,WBE,WBG,Z1Q,WB3" },

  // Hycross
  { model: "INNOVA HYCROSS", code: "INNCA", name: "ZX eDrive HYBRID 7S", fuel: "HYBRID", interior: "BROWN", extCodes: "040", extNames: "SUPER WHITE" },
  { model: "INNOVA HYCROSS", code: "INNCB", name: "VX eDrive HYBRID 7S", fuel: "HYBRID", interior: "2 TONE ASH BROWN", extCodes: "089", extNames: "PLATINUM WHITE PEARL" },
  { model: "INNOVA HYCROSS", code: "INNCC", name: "VX eDrive HYBRID 8S", fuel: "HYBRID", interior: "2 TONE ASH BROWN", extCodes: "218", extNames: "ATTITUDE BLACK MC" },
  { model: "INNOVA HYCROSS", code: "INNCD", name: "GX eDrive HYBRID 7S", fuel: "HYBRID", interior: "BLACK", extCodes: "221", extNames: "BLACKISH AGEHA GF" },
  { model: "INNOVA HYCROSS", code: "INNCE", name: "GX eDrive HYBRID 8S", fuel: "HYBRID", interior: "BLACK", extCodes: "1L0", extNames: "SILVER METALLIC" },
  { model: "INNOVA HYCROSS", code: "INNCF", name: "G eDrive HYBRID 7S", fuel: "HYBRID", interior: "BLACK" },
  { model: "INNOVA HYCROSS", code: "INNCG", name: "G eDrive HYBRID 8S", fuel: "HYBRID", interior: "BLACK" },
  { model: "INNOVA HYCROSS", code: "INNC1", name: "GX PETROL 7S", fuel: "PETROL", interior: "BLACK" },
  { model: "INNOVA HYCROSS", code: "INNC2", name: "GX PETROL 8S", fuel: "PETROL", interior: "BLACK" },

  // Crysta (IMVIQ repeats with two colours)
  { model: "INNOVA CRYSTA", code: "IMVIQ", name: "ZX - 7", fuel: "DIESEL", interior: "Black & Hazel Brown", extCodes: "040", extNames: "SUPER WHITE" },
  { model: "INNOVA CRYSTA", code: "IMVIQ", name: "ZX - 7", fuel: "DIESEL", interior: "Black & Hazel Brown", extCodes: "089", extNames: "PLATINUM WHITE PEARL" },
  { model: "INNOVA CRYSTA", code: "IMVIR", name: "VX - 8", fuel: "DIESEL", interior: "BLACK" },
  { model: "INNOVA CRYSTA", code: "IMVIS", name: "VX - 7", fuel: "DIESEL", interior: "BLACK", extCodes: "218", extNames: "ATTITUDE BLACK MC" },
  { model: "INNOVA CRYSTA", code: "IMVIT", name: "GX + (8)", fuel: "DIESEL", interior: "BLACK", extCodes: "4V8", extNames: "AVANT GARDE BRONZE" },
  { model: "INNOVA CRYSTA", code: "IMVIU", name: "GX + (7)", fuel: "DIESEL", interior: "BLACK" },
  { model: "INNOVA CRYSTA", code: "IMVIV", name: "GX - 8", fuel: "DIESEL", interior: "BLACK" },
  { model: "INNOVA CRYSTA", code: "IMVIW", name: "GX - 7", fuel: "DIESEL", interior: "BLACK" },

  // Hyryder
  { model: "URBAN CRUISER HYRYDER", code: "D22U4", name: "V - eDrive", fuel: "HYBRID", interior: "BLACK & BROWN", extCodes: "C9J", extNames: "CAFE WHITE & MIDNIGHT BLACK" },
  { model: "URBAN CRUISER HYRYDER", code: "D22U5", name: "G - eDrive", fuel: "HYBRID", interior: "BLACK & BROWN", extCodes: "ERD", extNames: "ENTICING SILVER & MIDNIGHT BLACK" },
  { model: "URBAN CRUISER HYRYDER", code: "D22U6", name: "S - eDrive", fuel: "HYBRID", interior: "BLACK & BROWN", extCodes: "ESL", extNames: "SPORTIN RED & MIDNIGHT BLACK" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BA", name: "V - AT", fuel: "PETROL", interior: "BLACK" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BB", name: "V - MT", fuel: "PETROL", interior: "BLACK" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BC", name: "V - AT 4WD", fuel: "PETROL", interior: "BLACK", extCodes: "WBE", extNames: "ENTICING SILVER" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BD", name: "G - AT", fuel: "PETROL", interior: "BLACK", extCodes: "WBF", extNames: "GAMING GREY" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BE", name: "G - MT", fuel: "PETROL", interior: "BLACK", extCodes: "WBG", extNames: "SPORTIN RED" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BF", name: "S - AT", fuel: "PETROL", interior: "BLACK", extCodes: "ZAM", extNames: "MIDNIGHT BLACK" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BG", name: "S - MT", fuel: "PETROL", interior: "BLACK", extCodes: "ZHJ", extNames: "CAFE WHITE" },
  { model: "URBAN CRUISER HYRYDER", code: "D22BH", name: "E - MT", fuel: "PETROL", interior: "BLACK", extCodes: "ZQD", extNames: "CAVE BLACK" },

  // Glanza (D22 CNG + D27 Turbo blocks are tagged "Glanza" in the source)
  { model: "GLANZA", code: "D22C7", name: "G - MT (CNG)", fuel: "CNG", interior: "BLACK" },
  { model: "GLANZA", code: "D22C8", name: "S - MT (CNG)", fuel: "CNG", interior: "BLACK" },
  { model: "GLANZA", code: "D27QA", name: "V AT (TURBO)", fuel: "PETROL", interior: "BLACK", extCodes: "ZHJ", extNames: "CAFE WHITE" },
  { model: "GLANZA", code: "D27QB", name: "V MT (TURBO)", fuel: "PETROL", interior: "BLACK", extCodes: "WBE", extNames: "ENTICING SILVER" },
  { model: "GLANZA", code: "D27QC", name: "G AT (TURBO)", fuel: "PETROL", interior: "BLACK", extCodes: "WBF", extNames: "GAMING GREY" },
  { model: "GLANZA", code: "D27QD", name: "G MT (TURBO)", fuel: "PETROL", interior: "BLACK", extCodes: "WBG", extNames: "SPORTIN RED" },
  { model: "GLANZA", code: "D27QE", name: "S+ AMT", fuel: "PETROL", interior: "BLACK", extCodes: "ZYE", extNames: "LUCENT ORANGE" },
  { model: "GLANZA", code: "D27QF", name: "S+ MT", fuel: "PETROL", interior: "BLACK", extCodes: "E86", extNames: "SPORTIN RED & MIDNIGHT" },
  { model: "GLANZA", code: "D27QG", name: "S AMT", fuel: "PETROL", interior: "BLACK", extCodes: "E85", extNames: "ENTICING SILVER & MIDNIGHT" },
  { model: "GLANZA", code: "D27QH", name: "S MT", fuel: "PETROL", interior: "BLACK", extCodes: "E5G", extNames: "CAFE WHITE & MIDNIGHT" },
  { model: "GLANZA", code: "D27QI", name: "E MT", fuel: "PETROL", interior: "BLACK", extCodes: "WB3", extNames: "BLUISH BLACK" },
  { model: "GLANZA", code: "D27Q0", name: "E MT (CNG)", fuel: "CNG", interior: "BLACK" },

  // Camry (CMRCM x6, CMRCS x5)
  { model: "CAMRY", code: "CMRCM", name: "HYBRID", fuel: "HYBRID", interior: "YELLOW BROWN & BLACK", extCodes: "089", extNames: "PLATINUM WHITE PEARL MC" },
  { model: "CAMRY", code: "CMRCM", name: "HYBRID", fuel: "HYBRID", interior: "YELLOW BROWN & BLACK", extCodes: "218", extNames: "ATTITUDE BLACK MC" },
  { model: "CAMRY", code: "CMRCM", name: "HYBRID", fuel: "HYBRID", interior: "YELLOW BROWN & BLACK", extCodes: "1L5", extNames: "PRECIOUS METAL" },
  { model: "CAMRY", code: "CMRCM", name: "HYBRID", fuel: "HYBRID", interior: "YELLOW BROWN & BLACK", extCodes: "3U5", extNames: "EMOTIONAL RED" },
  { model: "CAMRY", code: "CMRCM", name: "HYBRID", fuel: "HYBRID", interior: "YELLOW BROWN & BLACK", extCodes: "8X8", extNames: "DARK BLUE METALLIC" },
  { model: "CAMRY", code: "CMRCM", name: "HYBRID", fuel: "HYBRID", interior: "YELLOW BROWN & BLACK", extCodes: "1H5", extNames: "CEMENT GREY" },
  { model: "CAMRY", code: "CMRCS", name: "HYBRID (Dual tone)", fuel: "HYBRID", interior: "YELLOW BROWN", extCodes: "08B", extNames: "PEARL WHITE & M BLACK" },
  { model: "CAMRY", code: "CMRCS", name: "HYBRID (Dual tone)", fuel: "HYBRID", interior: "YELLOW BROWN", extCodes: "1HB", extNames: "CEMENT GREY & M BLACK" },
  { model: "CAMRY", code: "CMRCS", name: "HYBRID (Dual tone)", fuel: "HYBRID", interior: "YELLOW BROWN", extCodes: "1LB", extNames: "PRECIOUS METAL & M BLACK" },
  { model: "CAMRY", code: "CMRCS", name: "HYBRID (Dual tone)", fuel: "HYBRID", interior: "YELLOW BROWN", extCodes: "3UB", extNames: "EMOTIONAL RED & M BLACK" },
  { model: "CAMRY", code: "CMRCS", name: "HYBRID (Dual tone)", fuel: "HYBRID", interior: "YELLOW BROWN", extCodes: "8XB", extNames: "DARK BLUE & M BLACK" },

  // Land Cruiser 300
  { model: "LAND CRUISER 300", code: "LCWL0", name: "GR-S", fuel: "DIESEL", interior: "BLACK & DKRED", extCodes: "090", extNames: "PRECIOUS WHITE PEARL" },
  { model: "LAND CRUISER 300", code: "LCWL1", name: "GR-S", fuel: "DIESEL", interior: "GRS BLACK", extCodes: "218", extNames: "ATTITUDE BLACK" },
  { model: "LAND CRUISER 300", code: "LCWL2", name: "ZX", fuel: "DIESEL", interior: "BLACK" },
  { model: "LAND CRUISER 300", code: "LCWL3", name: "ZX", fuel: "DIESEL", interior: "BROWN" },

  // Urban Cruiser EBELLA (electric). Shared colours below are appended to every EBELLA variant.
  { model: "URBAN CRUISER EBELLA", code: "A32U1", name: "E1", fuel: "ELECTRIC", interior: "AB32 [BROWN]", extCodes: "ZHJ", extNames: "CAFE WHITE" },
  { model: "URBAN CRUISER EBELLA", code: "A32U2", name: "E2", fuel: "ELECTRIC", interior: "AB32 [BROWN]", extCodes: "WBE", extNames: "ENTICING SILVER" },
  { model: "URBAN CRUISER EBELLA", code: "A32U3", name: "E3", fuel: "ELECTRIC", interior: "AB32 [BROWN]", extCodes: "WBF", extNames: "GAMING GREY" },

  // Vellfire
  { model: "VELLFIRE", code: "VELE4", name: "HI", fuel: "HYBRID", interior: "BLACK", extCodes: "089", extNames: "PLATINUM WHITE PEARL" },
  { model: "VELLFIRE", code: "VELE5", name: "VIP", fuel: "HYBRID", interior: "BLACK", extCodes: "1L5", extNames: "PRECIOUS METAL" },
  { model: "VELLFIRE", code: "VELE6", name: "VIP", fuel: "HYBRID", interior: "BROWN", extCodes: "229", extNames: "NEUTRAL BLACK" },
  { model: "VELLFIRE", code: "VELE7", name: "VIP", fuel: "HYBRID", interior: "NEUTRAL BEIGE" },

  // Hilux
  { model: "HILUX", code: "HLXXA", name: "4x4 AT VX", fuel: "DIESEL", interior: "BLACK", extCodes: "089", extNames: "PEARL WHITE (X4,X5)" },
  { model: "HILUX", code: "HLXXB", name: "4x4 AT GX", fuel: "DIESEL", interior: "BLACK", extCodes: "218", extNames: "ATTITUDE BLACK MC (X4,X5)" },
  { model: "HILUX", code: "HLXXC", name: "4x2 AT GX", fuel: "DIESEL", interior: "BLACK", extCodes: "3U5", extNames: "EMOTIONAL RED (X4,X5)" },
];

// Colours listed at the bottom of a model block with no suffix — appended to every variant of that model.
const SHARED_COLOURS: Record<string, Array<{ code: string; name: string }>> = {
  "URBAN CRUISER EBELLA": [
    { code: "WBG", name: "SPORTIN RED" },
    { code: "WB3", name: "BLUISH BLACK" },
    { code: "E5G", name: "CAFE WHITE DUAL TONE" },
    { code: "E85", name: "ENTICING SILVER DUAL TONE" },
    { code: "E86", name: "SPORTIN RED DUAL TONE" },
    { code: "FDC", name: "LAND BREEZE GREEN DUAL TONE" },
  ],
  HILUX: [
    { code: "IM2", name: "ASH" },
    { code: "040", name: "SUPER WHITE (X6,X7)" },
    { code: "5C7", name: "SULFUR METTALIC" },
  ],
};

function formatExterior(pairs: Array<{ code: string; name: string }>): string {
  const seen = new Set<string>();
  return pairs
    .filter((p) => {
      const key = `${p.code}|${p.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((p) => (p.code ? `${p.code}: ${p.name}` : p.name))
    .join("; ");
}

async function main() {
  // Collapse rows that share (model, code) and expand the exterior colour csv.
  type Agg = { name: string; fuel: string; interior: string; ext: Array<{ code: string; name: string }> };
  const groups = new Map<string, Agg>();

  for (const r of ROWS) {
    const key = `${r.model}|${r.code}`;
    if (!groups.has(key)) {
      groups.set(key, { name: r.name, fuel: r.fuel, interior: r.interior, ext: [] });
    }
    const g = groups.get(key)!;
    const codes = r.extCodes ? r.extCodes.split(/[,\s]+/).filter(Boolean) : [];
    const names = r.extNames ? r.extNames.split(/\s*;\s*/).filter(Boolean) : [];
    if (codes.length === 0 && names.length === 0) continue;
    if (codes.length > 0 && codes.length === names.length) {
      for (let i = 0; i < codes.length; i++) g.ext.push({ code: codes[i], name: names[i] });
    } else if (codes.length > 0 && names.length === 1) {
      // One descriptive name shared across multiple codes (treat the name as free text under the first code)
      g.ext.push({ code: codes.join(","), name: names[0] });
    } else if (codes.length > 0 && names.length === 0) {
      for (const c of codes) g.ext.push({ code: c, name: "" });
    } else if (codes.length === 0 && names.length > 0) {
      for (const n of names) g.ext.push({ code: "", name: n });
    }
  }

  // Append shared colours (unsuffixed rows) to every variant of the matching model.
  for (const [model, shared] of Object.entries(SHARED_COLOURS)) {
    for (const [key, g] of groups) {
      if (key.startsWith(`${model}|`)) g.ext.push(...shared);
    }
  }

  // Upsert models first.
  const modelNames = new Set<string>();
  for (const r of ROWS) modelNames.add(r.model);
  for (const name of modelNames) {
    await prisma.carModel.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // Upsert variants.
  const models = await prisma.carModel.findMany();
  const modelId = Object.fromEntries(models.map((m) => [m.name, m.id]));
  let created = 0;
  let updated = 0;
  for (const [key, g] of groups) {
    const [modelName, code] = key.split("|");
    const data = {
      name: g.name,
      code,
      fuel: g.fuel || null,
      interiorColour: g.interior || null,
      exteriorColours: g.ext.length ? formatExterior(g.ext) : null,
      isActive: true,
    };
    const existing = await prisma.variant.findUnique({
      where: { modelId_code: { modelId: modelId[modelName], code } },
    });
    if (existing) {
      await prisma.variant.update({ where: { id: existing.id }, data });
      updated++;
    } else {
      await prisma.variant.create({ data: { ...data, modelId: modelId[modelName] } });
      created++;
    }
  }

  console.log(`models: ${modelNames.size}, variants created: ${created}, updated: ${updated}`);

  const summary = await prisma.carModel.findMany({
    include: { _count: { select: { variants: true } } },
    orderBy: { name: "asc" },
  });
  for (const m of summary) console.log(`  ${m.name}: ${m._count.variants} variants`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
