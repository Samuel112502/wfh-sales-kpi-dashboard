export const rm = (n) =>
  n == null
    ? "—"
    : "RM " +
      Number(n).toLocaleString("en-MY", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

export const pct = (n) =>
  n == null ? "—" : Number(n).toLocaleString("en-MY", { maximumFractionDigits: 1 }) + "%";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// "2026-12" → "December 2026"
export const monthLabel = (ym) => {
  const [year, month] = ym.split("-");
  return `${MONTH_NAMES[Number(month) - 1]} ${year}`;
};