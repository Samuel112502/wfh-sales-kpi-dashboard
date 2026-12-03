"""HTTP routes for the Sales KPI Dashboard.

Thin handlers — they acquire a connection and delegate to `db`. The KPI math
lives in `db.summary()`.
"""

from datetime import date

from fastapi import APIRouter, Path, Query
from pydantic import BaseModel, Field

import db

router = APIRouter()


class SaleIn(BaseModel):
    sale_date: date
    product: str
    category: str
    channel: str
    quantity: int
    unit_price: float
    discount_pct: float = 0
    status: str = "completed"


class TargetIn(BaseModel):
    target_amount: float = Field(gt=0)


@router.get("/summary")
async def get_summary(
    year: int | None = Query(None, ge=2000, le=2100),
    quarter: int | None = Query(None, ge=1, le=4),
    month: int | None = Query(None, ge=1, le=12),
    category: str | None = None,
    channel: str | None = None,
):
    async with db.pool.acquire() as conn:
        return await db.summary(
            conn, year=year, quarter=quarter, month=month, category=category, channel=channel
        )


@router.get("/pace")
async def get_pace(month: str = Query(..., pattern=r"^\d{4}-(0[1-9]|1[0-2])$")):
    """Pace to target for one 'YYYY-MM' month (422 if missing or malformed)."""
    async with db.pool.acquire() as conn:
        return await db.pace(conn, month)


@router.get("/sales")
async def get_sales(
    year: int | None = Query(None, ge=2000, le=2100),
    quarter: int | None = Query(None, ge=1, le=4),
    month: int | None = Query(None, ge=1, le=12),
    category: str | None = None,
    channel: str | None = None,
):
    async with db.pool.acquire() as conn:
        return await db.list_sales(
            conn, year=year, quarter=quarter, month=month, category=category, channel=channel
        )


@router.post("/sales")
async def post_sale(sale: SaleIn):
    async with db.pool.acquire() as conn:
        return await db.create_sale(conn, sale.model_dump())


@router.delete("/sales/{sale_id}")
async def remove_sale(sale_id: int):
    async with db.pool.acquire() as conn:
        await db.delete_sale(conn, sale_id)
    return {"ok": True}


@router.get("/filters")
async def get_filters():
    async with db.pool.acquire() as conn:
        return await db.filters(conn)


@router.get("/targets")
async def get_targets(
    year: int | None = Query(None, ge=2000, le=2100),
    quarter: int | None = Query(None, ge=1, le=4),
    month: int | None = Query(None, ge=1, le=12),
):
    async with db.pool.acquire() as conn:
        return await db.list_targets(conn, year=year, quarter=quarter, month=month)


@router.put("/targets/{month}")
async def put_target(target: TargetIn, month: str = Path(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")):
    """Create or update one month's target (422 if month or amount is invalid)."""
    async with db.pool.acquire() as conn:
        return await db.set_target(conn, month, target.target_amount)