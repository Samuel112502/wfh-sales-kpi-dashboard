"""Database layer — connection pool, schema, seed data, and all queries.

Follows the app's convention of keeping schema + queries together with no
migration framework: `init_db()` creates the tables at startup and seeds
sample data the first time the database is empty.

The dashboard KPIs are computed in `summary()`.
"""

import calendar
import os
from datetime import date, datetime, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

import asyncpg

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://sales:sales@localhost:5442/sales"
)

# Shared connection pool, set by init_db().
pool: asyncpg.Pool | None = None

# The business runs on Malaysia time (UTC+8). The server clock is UTC, so
# date.today() would still be "yesterday" before 8am in Malaysia.
MYT = ZoneInfo("Asia/Kuala_Lumpur")


def today_myt() -> date:
    """Today's calendar date in Malaysia."""
    return datetime.now(MYT).date()

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS sales (
    id           SERIAL PRIMARY KEY,
    sale_date    DATE          NOT NULL,
    product      TEXT          NOT NULL,
    category     TEXT          NOT NULL,
    channel      TEXT          NOT NULL,          -- 'online' | 'in_store'
    quantity     INTEGER       NOT NULL,
    unit_price   NUMERIC(10,2) NOT NULL,
    discount_pct NUMERIC(5,2)  NOT NULL DEFAULT 0,
    status       TEXT          NOT NULL DEFAULT 'completed',  -- 'completed' | 'refunded'
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS monthly_targets (
    id            SERIAL PRIMARY KEY,
    month         TEXT          NOT NULL UNIQUE,   -- 'YYYY-MM'
    target_amount NUMERIC(12,2) NOT NULL
);
"""


async def init_db():
    global pool
    pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10)
    async with pool.acquire() as conn:
        await conn.execute(SCHEMA_SQL)
        await seed_if_empty(conn)


async def close_db():
    if pool is not None:
        await pool.close()


# --------------------------------------------------------------------------- #
# Revenue helper
# --------------------------------------------------------------------------- #

def _line_net(r):
    """Net revenue for a single sale line: gross less the percentage discount."""
    gross = r["quantity"] * r["unit_price"]
    return float(gross * (1 - r["discount_pct"] / 100))


# --------------------------------------------------------------------------- #
# Filters
# --------------------------------------------------------------------------- #

def _build_filters(year, quarter, month, category, channel):
    """Return (where_sql, params) for the shared sales filters.

    year / quarter / month are numbers and combine freely, e.g. month=12 with
    no year means "every December".
    """
    clauses, params = [], []
    for part, value in (("YEAR", year), ("QUARTER", quarter), ("MONTH", month)):
        if value:
            params.append(value)
            clauses.append(f"EXTRACT({part} FROM sale_date)::int = ${len(params)}")
    if category:
        params.append(category)
        clauses.append(f"category = ${len(params)}")
    if channel:
        params.append(channel)
        clauses.append(f"channel = ${len(params)}")
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    return where, params


async def _period_targets(conn, year, quarter, month):
    """Monthly targets ({'YYYY-MM': amount}) that fall inside the period."""
    rows = await conn.fetch("SELECT month, target_amount FROM monthly_targets")
    targets = {}
    for r in rows:
        y, m = (int(p) for p in r["month"].split("-"))
        q = (m - 1) // 3 + 1
        if (not year or y == year) and (not quarter or q == quarter) and (not month or m == month):
            targets[r["month"]] = float(r["target_amount"])
    return targets


# --------------------------------------------------------------------------- #
# Summary KPIs
# --------------------------------------------------------------------------- #

async def summary(conn, year=None, quarter=None, month=None, category=None, channel=None):
    where, params = _build_filters(year, quarter, month, category, channel)
    all_rows = await conn.fetch(f"SELECT * FROM sales {where}", *params)
    # Refunded sales earned nothing: KPIs count completed sales only.
    rows = [r for r in all_rows if r["status"] == "completed"]
    refunded = [r for r in all_rows if r["status"] == "refunded"]

    # Totals
    total_revenue = 0.0
    order_count = 0
    for r in rows:
        total_revenue += _line_net(r)
        order_count += 1

    aov = total_revenue / order_count if order_count else 0.0

    # Revenue by category
    by_category = {}
    for r in rows:
        subtotal = by_category.get(r["category"], 0)
        subtotal += _line_net(r)
        by_category[r["category"]] = subtotal

    # Revenue by channel
    by_channel = {"online": 0.0, "in_store": 0.0}
    for r in rows:
        # Exact match: a substring test like `"in" in ch` also matches "online".
        ch = r["channel"]
        by_channel[ch] = by_channel.get(ch, 0.0) + _line_net(r)

    # Target attainment for the selected period: the sum of its monthly targets.
    # Only when every month that has sales also has a target; otherwise sales
    # from a month without a target would inflate the percentage.
    targets = await _period_targets(conn, year, quarter, month)
    sale_months = {r["sale_date"].strftime("%Y-%m") for r in rows}
    if targets and sale_months <= set(targets):
        target = sum(targets.values())
    else:
        target = None
    attainment_pct = round(total_revenue / target * 100, 1) if target else None

    # Refunds: share of all orders that were refunded, and the money given back.
    refund_count = len(refunded)
    refund_amount = sum(_line_net(r) for r in refunded)
    all_orders = order_count + refund_count
    refund_rate_pct = round(refund_count / all_orders * 100, 1) if all_orders else None

    return {
        "total_revenue": round(total_revenue, 2),
        "order_count": order_count,
        "avg_order_value": round(aov, 2),
        "target": float(target) if target is not None else None,
        "attainment_pct": attainment_pct,
        "refund_count": refund_count,
        "refund_amount": round(refund_amount, 2),
        "refund_rate_pct": refund_rate_pct,
        "by_category": [
            {"category": k, "revenue": round(v, 2)} for k, v in sorted(by_category.items())
        ],
        "by_channel": [
            {"channel": k, "revenue": round(v, 2)} for k, v in by_channel.items()
        ],
    }


# --------------------------------------------------------------------------- #
# Pace to target
# --------------------------------------------------------------------------- #

def compute_pace(month: str, today: date, mtd: float, target):
    """Run-rate forecast for a 'YYYY-MM' month as of `today`.

    Pure function (no DB) so the edge cases are easy to check:
      - past month:   every day has elapsed, so projected == actual total
      - future month: 0 days elapsed, so there is nothing to project (None)
      - month length comes from the calendar (28/29/30/31, leap years)
      - no target (or 0): pace vs target is None rather than a division error
    """
    year, mon = (int(p) for p in month.split("-"))
    days_in_month = calendar.monthrange(year, mon)[1]
    first_day = date(year, mon, 1)
    last_day = date(year, mon, days_in_month)

    if today > last_day:
        period, days_elapsed = "past", days_in_month
    elif today < first_day:
        period, days_elapsed = "future", 0
    else:
        period, days_elapsed = "current", today.day  # today counts as elapsed

    projected = mtd / days_elapsed * days_in_month if days_elapsed else None

    target = float(target) if target else None
    if projected is not None and target:
        pace_gap = projected - target
        pace_pct = round(projected / target * 100, 1)
        status = "on_track" if projected >= target else "at_risk"
    else:
        pace_gap = pace_pct = status = None

    return {
        "month": month,
        "today": today.isoformat(),
        "period": period,
        "days_elapsed": days_elapsed,
        "days_in_month": days_in_month,
        "mtd_revenue": round(mtd, 2),
        "projected_revenue": round(projected, 2) if projected is not None else None,
        "target": target,
        "pace_gap": round(pace_gap, 2) if pace_gap is not None else None,
        "pace_pct": pace_pct,
        "status": status,
    }


async def pace(conn, month):
    """Pace to target for a month. Uses all categories and channels, since the
    monthly target is company-wide; sales dated after today are not counted."""
    today = today_myt()
    rows = await conn.fetch(
        "SELECT quantity, unit_price, discount_pct FROM sales"
        " WHERE status = 'completed'"
        " AND to_char(sale_date, 'YYYY-MM') = $1 AND sale_date <= $2",
        month,
        today,
    )
    mtd = sum(_line_net(r) for r in rows)
    target = await conn.fetchval(
        "SELECT target_amount FROM monthly_targets WHERE month = $1", month
    )
    return compute_pace(month, today, mtd, target)


# --------------------------------------------------------------------------- #
# Sales CRUD
# --------------------------------------------------------------------------- #

async def list_sales(conn, year=None, quarter=None, month=None, category=None, channel=None):
    where, params = _build_filters(year, quarter, month, category, channel)
    rows = await conn.fetch(
        f"SELECT * FROM sales {where} ORDER BY sale_date DESC, id DESC", *params
    )
    sales = []
    for r in rows:
        sale = dict(r)
        sale["net_amount"] = round(_line_net(r), 2)
        sales.append(sale)
    return sales


async def create_sale(conn, s):
    row = await conn.fetchrow(
        "INSERT INTO sales (sale_date, product, category, channel, quantity,"
        " unit_price, discount_pct, status)"
        " VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
        s["sale_date"],
        s["product"],
        s["category"],
        s["channel"],
        int(s["quantity"]),
        Decimal(str(s["unit_price"])),
        Decimal(str(s.get("discount_pct") or 0)),
        s.get("status") or "completed",
    )
    return dict(row)


async def delete_sale(conn, sale_id):
    await conn.execute("DELETE FROM sales WHERE id = $1", sale_id)


async def filters(conn):
    cats = await conn.fetch("SELECT DISTINCT category FROM sales ORDER BY category")
    chans = await conn.fetch("SELECT DISTINCT channel FROM sales ORDER BY channel")
    # Years with sales or a target (so a target set for next year is selectable).
    years = await conn.fetch(
        "SELECT EXTRACT(YEAR FROM sale_date)::int AS y FROM sales"
        " UNION SELECT split_part(month, '-', 1)::int FROM monthly_targets"
        " ORDER BY y DESC"
    )
    return {
        "categories": [r["category"] for r in cats],
        "channels": [r["channel"] for r in chans],
        "years": [r["y"] for r in years],
    }


async def list_targets(conn, year=None, quarter=None, month=None):
    """Monthly targets inside the period, newest first."""
    targets = await _period_targets(conn, year, quarter, month)
    return [
        {"month": m, "target_amount": amount}
        for m, amount in sorted(targets.items(), reverse=True)
    ]


async def set_target(conn, month, amount):
    """Create or update the target for a 'YYYY-MM' month."""
    row = await conn.fetchrow(
        "INSERT INTO monthly_targets (month, target_amount) VALUES ($1, $2)"
        " ON CONFLICT (month) DO UPDATE SET target_amount = EXCLUDED.target_amount"
        " RETURNING month, target_amount",
        month,
        Decimal(str(amount)),
    )
    return {"month": row["month"], "target_amount": float(row["target_amount"])}


# --------------------------------------------------------------------------- #
# Seed data (first boot only) — dated relative to today so the current month is
# always partially elapsed and the pacing feature stays demonstrable.
# --------------------------------------------------------------------------- #

def _month_str(d: date, back: int) -> str:
    y, m = d.year, d.month - back
    while m <= 0:
        m += 12
        y -= 1
    return f"{y}-{m:02d}"


async def seed_if_empty(conn):
    n = await conn.fetchval("SELECT COUNT(*) FROM sales")
    if n and n > 0:
        return

    today = today_myt()
    categories = [
        ("Cafe", ["Latte", "Iced Tea", "Sandwich", "Protein Bar"]),
        ("Pro Shop", ["Paddle", "Grip Tape", "Ball Pack", "Cap"]),
        ("Coaching", ["Private Lesson", "Group Clinic"]),
        ("Court Booking", ["Peak Hour", "Off-Peak Hour"]),
    ]
    channels = ["online", "in_store"]
    prices = [15, 20, 28, 35, 45, 60, 85, 120]
    discounts = [0, 0, 0, 0, 10, 15, 20]

    rows = []
    for d in range(75):  # today back to 74 days ago
        day = today - timedelta(days=d)
        count = 1 + ((d * 3 + 1) % 3)  # 1..3 sales per day
        for i in range(count):
            k = d + i
            cat, products = categories[k % len(categories)]
            product = products[(k // 2) % len(products)]
            channel = channels[k % 2]
            quantity = 1 + (k % 4)
            unit_price = prices[k % len(prices)]
            discount = discounts[k % len(discounts)]
            status = "refunded" if (k % 13 == 0) else "completed"
            rows.append(
                (day, product, cat, channel, quantity, Decimal(unit_price), Decimal(discount), status)
            )

    await conn.executemany(
        "INSERT INTO sales (sale_date, product, category, channel, quantity,"
        " unit_price, discount_pct, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
        rows,
    )

    for back in range(3):
        await conn.execute(
            "INSERT INTO monthly_targets (month, target_amount) VALUES ($1, $2)"
            " ON CONFLICT (month) DO NOTHING",
            _month_str(today, back),
            Decimal(10000),
        )
