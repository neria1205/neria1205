# 09 — Economy, Security and Foreign Relations

Keep these systems **simplified but interconnected**. Every decision has political consequences, and no policy has a guaranteed outcome: effects include lag and seeded uncertainty.

## Economy
**Indicators:** GDP growth, inflation, unemployment, cost of living, revenue, spending, deficit, debt, credit rating, investment, housing affordability, business confidence.

**Actions:** taxes, spending, the budget, infrastructure projects, reforms, subsidies, industry support, economic agreements.

**Model:** a small system of difference equations, updated monthly, with all coefficients in `config/economy.json`. Example: cutting spending improves the deficit, hurts the coalition partners who lost budgets, and dents approval among the groups affected.

## Security
**Variables:** national threat level, regional fronts (as abstract entities), military readiness, reserve mobilization, the security cabinet, public security confidence.

**Rules:** security events affect polls (rally effects and blame effects), the economy and the coalition. Keep the content abstract and non-graphic.

## Foreign relations
Each actor (states and organizations, from `data/foreign.json`) has: diplomatic relations, trade, security cooperation, trust, pressure, agreements, disputes and active negotiations.

Foreign leaders are fictionalized actors with their own interests. The real-person rules from `03-characters.md` apply to real foreign leaders as well.

Available actions: diplomacy, agreements, managing crises.
