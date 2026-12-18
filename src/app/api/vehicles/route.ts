import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

// Public vehicle tree for the cascading selector: brands → models → years → engines.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const level = sp.get("level");
  const currentYear = new Date().getFullYear();

  if (level === "brands") {
    const brands = await db.vehicleBrand.findMany({ orderBy: [{ isPopular: "desc" }, { name: "asc" }], select: { id: true, name: true, isPopular: true } });
    return NextResponse.json(brands, { headers: { "Cache-Control": "public, max-age=300" } });
  }
  if (level === "models") {
    const brandId = sp.get("brandId") ?? "";
    const models = await db.vehicleModel.findMany({ where: { brandId }, orderBy: [{ series: "asc" }, { yearFrom: "asc" }], select: { id: true, name: true, series: true, yearFrom: true, yearTo: true } });
    return NextResponse.json(models);
  }
  if (level === "years") {
    const modelId = sp.get("modelId") ?? "";
    const engines = await db.engine.findMany({ where: { modelId }, select: { yearFrom: true, yearTo: true } });
    const years = new Set<number>();
    engines.forEach((e) => {
      for (let y = e.yearFrom; y <= (e.yearTo ?? currentYear); y++) years.add(y);
    });
    return NextResponse.json([...years].sort((a, b) => b - a));
  }
  if (level === "engines") {
    const modelId = sp.get("modelId") ?? "";
    const year = Number(sp.get("year"));
    const engines = await db.engine.findMany({
      where: { modelId, ...(year ? { yearFrom: { lte: year }, OR: [{ yearTo: null }, { yearTo: { gte: year } }] } : {}) },
      orderBy: [{ fuel: "asc" }, { powerHp: "asc" }],
      select: { id: true, name: true, fuel: true, powerHp: true, engineCode: true, yearFrom: true, yearTo: true },
    });
    return NextResponse.json(engines);
  }
  return NextResponse.json({ error: "invalid level" }, { status: 400 });
}
