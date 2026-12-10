
import { describe, it, expect } from "vitest";
import { filterAndSortRoadmap } from "./roadmapUtils.js";

describe("filterAndSortRoadmap", () => {
  const createItems = () => [
    {
      id: 1,
      title: "Study Python",
      category: "Programming",
      tags: ["coding", "backend"],
      completed: false,
      day: 3,
      order: 2,
      dueDate: "2026-12-15",
    },
    {
      id: 2,
      title: "Review Algebra",
      category: "Mathematics",
      tags: ["study"],
      completed: true,
      day: 2,
      order: 0,
      dueDate: null,
    },
    {
      id: 3,
      title: "Practice JavaScript",
      category: "Programming",
      tags: ["frontend"],
      completed: true,
      day: 1,
      order: 3,
      dueDate: "2026-12-10",
    },
    {
      id: 4,
      title: "Read Documentation",
      category: "Programming",
      tags: ["research"],
      completed: false,
      day: 4,
      order: 1,
      dueDate: null,
    },
  ];

  const getIds = (items) => items.map((item) => item.id);

  it("filters by exact category", () => {
    const result = filterAndSortRoadmap(
      createItems(), "Programming", "all", "", "order"
    );

    expect(getIds(result)).toEqual([4, 1, 3]);
  });

  it("preserves case-sensitive category filtering", () => {
    const result = filterAndSortRoadmap(
      createItems(), "programming", "all", "", "order"
    );

    expect(result).toEqual([]);
  });

  it("filters completed items", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "completed", "", "order"
    );

    expect(getIds(result)).toEqual([2, 3]);
  });

  it("filters incomplete items", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "incomplete", "", "order"
    );

    expect(getIds(result)).toEqual([4, 1]);
  });

  it("searches titles using case-insensitive substring matching", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "PYTHON", "order"
    );

    expect(getIds(result)).toEqual([1]);
  });

  it("searches categories using case-insensitive substring matching", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "MATH", "order"
    );

    expect(getIds(result)).toEqual([2]);
  });

  it("searches tags using case-insensitive substring matching", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "FRONT", "order"
    );

    expect(getIds(result)).toEqual([3]);
  });

  it("applies category, status, and search filters together", () => {
    const result = filterAndSortRoadmap(
      createItems(), "Programming", "incomplete", "coding", "order"
    );

    expect(getIds(result)).toEqual([1]);
  });

  it("handles missing searchable properties", () => {
    const items = [
      { id: 1, order: 0 },
      { id: 2, title: "Python", order: 1 },
    ];

    const result = filterAndSortRoadmap(
      items, "all", "all", "python", "order"
    );

    expect(getIds(result)).toEqual([2]);
  });

  it("sorts by manual order", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "", "order"
    );

    expect(getIds(result)).toEqual([2, 4, 1, 3]);
  });

  it("sorts by day", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "", "day"
    );

    expect(getIds(result)).toEqual([3, 2, 1, 4]);
  });

  it("sorts by category with day as the tie-breaker", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "", "category"
    );

    expect(getIds(result)).toEqual([2, 3, 1, 4]);
  });

  it("sorts incomplete items first with manual order as the tie-breaker", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "", "progress"
    );

    expect(getIds(result)).toEqual([4, 1, 2, 3]);
  });

  it("sorts by due date and places missing dates last in day order", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "", "date"
    );

    expect(getIds(result)).toEqual([3, 1, 2, 4]);
  });

  it("preserves relative order for identical populated due dates", () => {
    const items = [
      { id: 1, day: 5, dueDate: "2026-12-10" },
      { id: 2, day: 1, dueDate: "2026-12-10" },
    ];

    const result = filterAndSortRoadmap(
      items, "all", "all", "", "date"
    );

    expect(getIds(result)).toEqual([1, 2]);
  });

  it("sorts missing due dates by day, treating missing days as zero", () => {
    const items = [
      { id: 1, day: 4, dueDate: null },
      { id: 2, dueDate: "" },
      { id: 3, day: 2 },
    ];

    const result = filterAndSortRoadmap(
      items, "all", "all", "", "date"
    );

    expect(getIds(result)).toEqual([2, 3, 1]);
  });

  it("treats missing day values as zero", () => {
    const items = [
      { id: 1, day: 3 },
      { id: 2, day: null },
      { id: 3, day: 1 },
      { id: 4 },
    ];

    const result = filterAndSortRoadmap(
      items, "all", "all", "", "day"
    );

    expect(getIds(result)).toEqual([2, 4, 3, 1]);
  });

  it("treats missing manual order values as zero", () => {
    const items = [
      { id: 1, order: 3 },
      { id: 2, order: null },
      { id: 3, order: 1 },
      { id: 4 },
    ];

    const result = filterAndSortRoadmap(
      items, "all", "all", "", "order"
    );

    expect(getIds(result)).toEqual([2, 4, 3, 1]);
  });

  it("treats missing categories as empty strings", () => {
    const items = [
      { id: 1, category: "Programming", day: 1 },
      { id: 2, category: null, day: 3 },
      { id: 3, day: 1 },
    ];

    const result = filterAndSortRoadmap(
      items, "all", "all", "", "category"
    );

    expect(getIds(result)).toEqual([3, 2, 1]);
  });

  it("defaults to manual order for an unrecognized sorting mode", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "", "unknown"
    );

    expect(getIds(result)).toEqual([2, 4, 1, 3]);
  });

  it("returns an empty array for an empty collection", () => {
    const result = filterAndSortRoadmap(
      [], "all", "all", "", "order"
    );

    expect(result).toEqual([]);
  });

  it("returns an empty array when no items match", () => {
    const result = filterAndSortRoadmap(
      createItems(), "all", "all", "nonexistent", "order"
    );

    expect(result).toEqual([]);
  });

  it("does not mutate the original collection or item properties", () => {
    const items = Object.freeze(
      createItems().map((item) =>
        Object.freeze({
          ...item,
          tags: Object.freeze(item.tags),
        })
      )
    );

    const result = filterAndSortRoadmap(
      items, "Programming", "all", "", "day"
    );

    expect(items).toEqual(createItems());
    expect(result).not.toBe(items);
    expect(getIds(result)).toEqual([3, 1, 4]);
    expect(result).toEqual([items[2], items[0], items[3]]);
  });
});
