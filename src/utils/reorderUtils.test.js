import { describe, it, expect } from "vitest";
import { reorderItems } from "./reorderUtils.js";

describe("reorderItems", () => {
  const createItems = () => [
    { id: 1, title: "Item A", order: 0 },
    { id: 2, title: "Item B", order: 1 },
    { id: 3, title: "Item C", order: 2 },
    { id: 4, title: "Item D", order: 3 },
  ];

  it("moves an item forward using the original target index", () => {
    const result = reorderItems(createItems(), 2, 4);

    expect(result.map((item) => item.id)).toEqual([1, 3, 4, 2]);
  });

  it("moves an item backward using the original target index", () => {
    const result = reorderItems(createItems(), 4, 2);

    expect(result.map((item) => item.id)).toEqual([1, 4, 2, 3]);
  });

  it("assigns sequential zero-based order values after reordering", () => {
    const items = [
      { id: 1, order: 5 },
      { id: 2, order: 10 },
      { id: 3, order: 20 },
    ];

    const result = reorderItems(items, 1, 3);

    expect(result).toEqual([
      { id: 2, order: 0 },
      { id: 3, order: 1 },
      { id: 1, order: 2 },
    ]);
  });

  it("does not mutate the original array or item objects", () => {
    const items = Object.freeze(
      createItems().map((item) => Object.freeze(item))
    );

    const result = reorderItems(items, 1, 4);

    expect(items).toEqual(createItems());
    expect(result).not.toBe(items);

    for (const item of result) {
      const original = items.find((r) => r.id === item.id);
      expect(item).not.toBe(original);
    }
  });

  it("preserves item properties other than order", () => {
    const items = [
      {
        id: 1,
        title: "Study",
        category: "Education",
        completed: true,
        tags: ["coding"],
        order: 0,
      },
      {
        id: 2,
        title: "Exercise",
        category: "Health",
        completed: false,
        order: 1,
      },
    ];

    const result = reorderItems(items, 1, 2);

    expect(result).toEqual([
      { ...items[1], order: 0 },
      { ...items[0], order: 1 },
    ]);
  });
});