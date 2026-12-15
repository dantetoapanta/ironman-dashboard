const prisma = require("./prisma");

// Plans: exactly one ACTIVE plan drives the dashboard; archived plans stay
// viewable via ?plan=<key>. Before the Plan table existed (or if it is empty)
// every helper degrades to "no filter" so older data keeps working.
async function resolvePlan(planKey) {
  if (planKey) return prisma.plan.findUnique({ where: { key: String(planKey) } });
  return prisma.plan.findFirst({ where: { status: "ACTIVE" }, orderBy: { startDate: "desc" } });
}

const planWhere = (plan) => (plan ? { planId: plan.id } : {});

module.exports = { resolvePlan, planWhere };
