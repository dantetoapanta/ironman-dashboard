/* eslint-disable no-console */
// Loads the 2027 plan (Clearwater Marathon -> Gasparilla -> IRONMAN Jacksonville -> IRONMAN Florida)
// into the database WITHOUT touching the old plan: the existing 21-week 70.3 plan is kept as an
// ARCHIVED plan (still viewable in the app), and everything new hangs off a new ACTIVE plan.
//
//   node prisma/seed-plan-2027.js --dry-run     # print the plan summary, touch nothing
//   node prisma/seed-plan-2027.js               # load it (refuses if the plan already exists)
//   node prisma/seed-plan-2027.js --force       # replace this plan's weeks/sessions (completions on them are lost)
//
// Never run against production until you have reviewed the plan. Production-looking
// DATABASE_URLs are refused unless you add --i-have-reviewed-the-plan.
const { buildPlan } = require("./plan2027/build");

const args = new Set(process.argv.slice(2));
const j = (v) => JSON.stringify(v);
const iso = (d) => d.toISOString().slice(0, 10);

function summary(p) {
  console.log(`Plan ${p.plan.key}: ${p.phases.length} phases, ${p.weeks.length} weeks, ${p.sessions.length} sessions, ${p.races.length} races, ${p.scheduleProfiles.length} schedule profiles`);
  for (const r of p.races) console.log(`  race  ${iso(r.date)}  ${r.name}`);
  for (const b of p.benchmarks) console.log(`  test  ${iso(b.date)}  ${b.type}`);
}

async function main() {
  const built = buildPlan();
  summary(built);
  if (args.has("--dry-run")) return console.log("Dry run: nothing written.");

  const url = process.env.DATABASE_URL || "";
  if (/rlwy\.net|railway\.app|railway\.internal|amazonaws|neon\.tech|supabase/i.test(url) && !args.has("--i-have-reviewed-the-plan")) {
    throw new Error("DATABASE_URL looks like a hosted/production database. Review the plan first, then re-run with --i-have-reviewed-the-plan.");
  }

  const prisma = require("../src/lib/prisma");
  try {
    const existing = await prisma.plan.findUnique({ where: { key: built.plan.key } });
    if (existing && !args.has("--force")) throw new Error(`Plan ${built.plan.key} already exists. Use --force to replace it.`);

    // 1. The legacy plan: make sure it is a labelled ARCHIVED plan (the migration normally did this).
    let legacy = await prisma.plan.findUnique({ where: { key: "2026-703-florida" } });
    const orphanWeeks = await prisma.week.findMany({ where: { planId: null }, orderBy: { weekNumber: "asc" } });
    if (!legacy && orphanWeeks.length) {
      legacy = await prisma.plan.create({
        data: { key: "2026-703-florida", name: "IRONMAN 70.3 Florida build (Jul 20 - Dec 13, 2026)", startDate: orphanWeeks[0].startDate, endDate: orphanWeeks[orphanWeeks.length - 1].endDate, status: "ARCHIVED", notes: "Archived Dec 2026 after the race." },
      });
      await prisma.phase.updateMany({ where: { planId: null }, data: { planId: legacy.id } });
      await prisma.week.updateMany({ where: { planId: null }, data: { planId: legacy.id } });
    }
    if (legacy) await prisma.plan.update({ where: { id: legacy.id }, data: { status: "ARCHIVED" } });

    // 2. Replace this plan's rows if --force.
    if (existing) {
      await prisma.session.deleteMany({ where: { week: { planId: existing.id } } });
      await prisma.week.deleteMany({ where: { planId: existing.id } });
      await prisma.phase.deleteMany({ where: { planId: existing.id } });
      await prisma.race.deleteMany({ where: { planId: existing.id } });
      await prisma.plan.delete({ where: { id: existing.id } });
    }
    await prisma.plan.updateMany({ where: { status: "ACTIVE" }, data: { status: "ARCHIVED" } });

    // 3. New plan, phases, weeks, sessions.
    const plan = await prisma.plan.create({
      data: { key: built.plan.key, name: built.plan.name, startDate: built.plan.start, endDate: built.plan.end, status: "ACTIVE", notes: built.plan.notes || null },
    });
    const phaseId = {};
    for (const ph of built.phases) {
      const rec = await prisma.phase.create({ data: { planId: plan.id, order: ph.order, name: ph.name, kind: ph.kind, startWeek: ph.startWeek, endWeek: ph.endWeek, description: ph.description } });
      phaseId[ph.order] = rec.id;
    }
    let sessionCount = 0;
    for (const w of built.weeks) {
      const week = await prisma.week.create({
        data: {
          planId: plan.id, weekNumber: w.weekNumber, startDate: w.startDate, endDate: w.endDate, phaseId: phaseId[w.phaseOrder],
          runMileage: w.runMileage, bikeMileage: w.bikeMileage, swimYards: w.swimYards, focus: w.focus,
          kind: w.kind, bikeHours: w.bikeHours, longRunMi: w.longRunMi, longRideMi: w.longRideMi, strengthCount: w.strengthCount, totalHours: w.totalHours, provisional: !!w.provisional,
        },
      });
      const rows = built.sessions.filter((s) => s.weekNumber === w.weekNumber).map((s) => ({
        weekId: week.id, date: s.date, dayOfWeek: s.dayOfWeek, discipline: s.discipline, title: s.title, description: s.description,
        details: s.details, durationMin: s.durationMin ?? null, distanceMi: s.distanceMi ?? null, order: s.order,
      }));
      await prisma.session.createMany({ data: rows });
      sessionCount += rows.length;
    }

    // 4. Races: the four 2027 targets, plus the completed 70.3 as a record with its result.
    for (const r of built.races) {
      const data = {
        planId: plan.id, name: r.name, date: r.date, location: r.location, locationKey: r.locationKey, distance: r.distance, priority: r.priority,
        goals: j(r.goals), recommended: j(r.recommended), notes: r.notes, decisionDate: r.decisionDate || null, sortOrder: built.races.indexOf(r),
      };
      await prisma.race.upsert({ where: { key: r.key }, update: data, create: { key: r.key, ...data } });
    }
    const r703 = {
      planId: legacy ? legacy.id : null, name: "IRONMAN 70.3 Florida", date: new Date(Date.UTC(2026, 11, 13)), location: "Haines City, FL", locationKey: "haines-city",
      distance: "1.2 mi / 56 mi / 13.1 mi", priority: "A", goals: j({ A: "4:52:00" }), recommended: null,
      notes: "Completed. Result recorded from the athlete: swim 36:00, bike 2:45, run 1:50 (earlier 70.3 run was 1:38).",
      result: j({ swim: "36:00", bike: "2:45:00", run: "1:50:00", source: "athlete-reported" }), sortOrder: -1,
    };
    await prisma.race.upsert({ where: { key: "703-florida-2026" }, update: r703, create: { key: "703-florida-2026", ...r703 } });

    // 5. Schedule profiles for the 2027 calendar (old profiles are left alone; their date ranges ended Dec 13).
    const names = built.scheduleProfiles.map((p) => p.name);
    await prisma.scheduleProfile.deleteMany({ where: { name: { in: names } } });
    for (const sp of built.scheduleProfiles) {
      await prisma.scheduleProfile.create({ data: { name: sp.name, active: false, startDate: sp.startDate, endDate: sp.endDate, blocks: j(sp.blocks) } });
    }

    // 6. Race-day profile now points at the next A race (Jacksonville); the 70.3 stays in the Race table.
    const jax = built.races.find((r) => r.key.includes("jacksonville"));
    const profile = {
      raceName: jax.name, raceDate: jax.date, location: jax.location, swimDistance: "2.4 mi (3.86 km)", bikeDistance: "112 mi (180 km)", runDistance: "26.2 mi (42.2 km)",
      courseNotes: "Jacksonville: add course notes (swim current, bike surface/wind, run loops) from the athlete guide.",
      splitGoals: j(built.planASplits || { swim: "1:13:00", t1: "5:00", bike: "5:35:00", t2: "4:00", run: "3:48:00", total: "10:45:00" }),
      nutritionPlan: "Bike: 500-700 mg sodium/hr (not more carbs), 70-90 g carbs/hr, redundant sodium source. Run: 300-500 mg sodium/hr, 60-80 g carbs/hr. Rehearse everything in long rides.",
    };
    const rp = await prisma.raceProfile.findFirst();
    if (rp) await prisma.raceProfile.update({ where: { id: rp.id }, data: profile });
    else await prisma.raceProfile.create({ data: profile });

    console.log(`Loaded plan ${plan.key}: ${built.weeks.length} weeks, ${sessionCount} sessions. Legacy plan archived: ${legacy ? legacy.key : "none found"}.`);
  } finally {
    await require("../src/lib/prisma").$disconnect();
  }
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
