import { describe, expect, it } from "vitest";
import { bookingTotal, scheduleStatus, splitPlan, subtotal, vendorDue, vendorLines } from "./money";
import { addDays } from "./format";

describe("money", () => {
  it("totals line items and applies discount, never below zero", () => {
    const items = [{ qty: 2, rate: 1500 }, { qty: 600, rate: 250 }];
    expect(subtotal(items)).toBe(153_000);
    expect(bookingTotal({ items: items as never, discount: 3000 })).toBe(150_000);
    expect(bookingTotal({ items: items as never, discount: 1e9 })).toBe(0);
  });

  it("applies received money to instalments oldest first", () => {
    const rows = scheduleStatus(
      [
        { label: "Advance", amount: 100, due: "2026-01-01" },
        { label: "Second", amount: 100, due: "2026-01-10" },
        { label: "Balance", amount: 100, due: "2026-02-01" },
      ],
      150,
      "2026-01-15",
    );
    expect(rows.map((r) => r.st)).toEqual(["paid", "part", "due"]);
    expect(rows[1].got).toBe(50);
  });

  it("marks unpaid past instalments overdue", () => {
    const [r] = scheduleStatus([{ label: "Advance", amount: 100, due: "2026-01-01" }], 0, "2026-01-02");
    expect(r.st).toBe("over");
  });

  it("splits a plan that always adds up to the total", () => {
    const plan = splitPlan(123_457, "2027-03-01", [30, 40, 30], ["A", "B", "C"], addDays);
    expect(plan.reduce((s, r) => s + r.amount, 0)).toBe(123_457);
    expect(plan[0].amount % 100).toBe(0);
  });

  it("tracks what each vendor is owed", () => {
    const b = {
      id: "b1",
      items: [
        { vendorId: "v1", cost: 1000, name: "Stage" },
        { vendorId: "v1", cost: 500, name: "Flowers" },
        { vendorId: "self", cost: 0, name: "Coordination" },
        { vendorId: "", cost: 0, name: "Makeup" },
      ],
    };
    const lines = vendorLines(b as never, [{ bookingId: "b1", vendorId: "v1", amount: 600 } as never]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ cost: 1500, paid: 600 });
    expect(vendorDue(lines)).toBe(900);
  });
});
