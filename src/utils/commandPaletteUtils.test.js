import { describe, it, expect, vi } from "vitest";
import {
  buildSearchResults,
  runCommandPaletteSearch,
} from "./commandPaletteUtils.js";

function createEntities() {
  return {
    routines: [
      { id: 1, title: "Morning Python Practice" },
      { id: 2, title: "Evening Walk" },
    ],
    roadmap: [
      { id: 3, title: "Learn Python", day: 5 },
    ],
    goals: [
      { id: 4, title: "Master Python" },
    ],
    habits: [
      { id: 5, title: "Study Python Daily" },
    ],
    notes: [
      { id: 6, title: "Python Notes", content: "Study material" },
      { id: 7, title: "Programming Notes", content: "Python examples" },
      { id: 8, title: "", content: "Python exercises" },
    ],
  };
}

function search(query, entities = createEntities()) {
  return buildSearchResults(
    query,
    entities.routines,
    entities.roadmap,
    entities.goals,
    entities.habits,
    entities.notes
  );
}

function createMockDb(entities = createEntities()) {
  return {
    routines: {
      toArray: vi.fn().mockResolvedValue(entities.routines),
    },
    roadmap: {
      toArray: vi.fn().mockResolvedValue(entities.roadmap),
    },
    goals: {
      toArray: vi.fn().mockResolvedValue(entities.goals),
    },
    habits: {
      toArray: vi.fn().mockResolvedValue(entities.habits),
    },
    notes: {
      toArray: vi.fn().mockResolvedValue(entities.notes),
    },
  };
}

function createDeferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

describe("buildSearchResults", () => {
  it("matches routine titles", () => {
    expect(search("morning")).toEqual([
      {
        type: "routine",
        id: 1,
        title: "Morning Python Practice",
      },
    ]);
  });

  it("matches roadmap titles and preserves the day prefix", () => {
    expect(search("learn")).toEqual([
      {
        type: "roadmap",
        id: 3,
        title: "Day 5: Learn Python",
      },
    ]);
  });

  it("matches goal titles", () => {
    expect(search("master")).toEqual([
      {
        type: "goal",
        id: 4,
        title: "Master Python",
      },
    ]);
  });

  it("matches habit titles", () => {
    expect(search("daily")).toEqual([
      {
        type: "habit",
        id: 5,
        title: "Study Python Daily",
      },
    ]);
  });

  it("matches note titles", () => {
    expect(search("python notes")).toEqual([
      {
        type: "note",
        id: 6,
        title: "Python Notes",
      },
    ]);
  });

  it("matches note content while preserving the note title", () => {
    expect(search("examples")).toEqual([
      {
        type: "note",
        id: 7,
        title: "Programming Notes",
      },
    ]);
  });

  it("preserves the untitled-note fallback", () => {
    expect(search("exercises")).toEqual([
      {
        type: "note",
        id: 8,
        title: "Untitled note",
      },
    ]);
  });

  it("matches case-insensitive substrings", () => {
    expect(search("PYtHoN")).toEqual(search("python"));
    expect(search("PYtHoN")).toHaveLength(7);
  });

  it("preserves entity ordering and ordering within each entity", () => {
    const results = search("python");

    expect(results.map((result) => result.type)).toEqual([
      "routine",
      "roadmap",
      "goal",
      "habit",
      "note",
      "note",
      "note",
    ]);

    expect(results.map((result) => result.id)).toEqual([
      1, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it("limits combined results to the first 30 matches", () => {
    const entities = createEntities();

    entities.routines = Array.from(
      { length: 29 },
      (_, index) => ({
        id: index + 100,
        title: `Python Routine ${index}`,
      })
    );

    const results = search("python", entities);

    expect(results).toHaveLength(30);

    expect(results.slice(0, 29).map((result) => result.id))
      .toEqual(entities.routines.map((item) => item.id));

    expect(results[29]).toEqual({
      type: "roadmap",
      id: 3,
      title: "Day 5: Learn Python",
    });
  });

  it("handles missing searchable properties", () => {
    const entities = {
      routines: [{ id: 1 }],
      roadmap: [{ id: 2, title: null }],
      goals: [{ id: 3 }],
      habits: [{ id: 4, title: null }],
      notes: [
        { id: 5 },
        { id: 6, content: "Python examples" },
      ],
    };

    expect(search("python", entities)).toEqual([
      {
        type: "note",
        id: 6,
        title: "Untitled note",
      },
    ]);
  });

  it("returns an empty array when nothing matches", () => {
    expect(search("nonexistent")).toEqual([]);
  });

  it("returns an empty array for empty entity collections", () => {
    expect(
      buildSearchResults("python", [], [], [], [], [])
    ).toEqual([]);
  });

  it("does not search the formatted roadmap day prefix", () => {
    expect(search("day 5")).toEqual([]);
  });

  it("preserves the original query whitespace behavior", () => {
    expect(search(" python ")).toEqual([
      {
        type: "routine",
        id: 1,
        title: "Morning Python Practice",
      },
      {
        type: "habit",
        id: 5,
        title: "Study Python Daily",
      },
    ]);
  });

  it("does not mutate the original entity collections", () => {
    const entities = createEntities();

    for (const items of Object.values(entities)) {
      items.forEach((item) => Object.freeze(item));
      Object.freeze(items);
    }

    Object.freeze(entities);

    expect(search("python", entities)).toHaveLength(7);
    expect(entities).toEqual(createEntities());
  });
});

describe("runCommandPaletteSearch", () => {
  it("retrieves all five entity collections and updates current results", async () => {
    const db = createMockDb();
    const setResults = vi.fn();

    await runCommandPaletteSearch(
      db,
      "python",
      () => true,
      setResults
    );

    for (const table of Object.values(db)) {
      expect(table.toArray).toHaveBeenCalledTimes(1);
    }

    expect(setResults).toHaveBeenCalledTimes(1);
    expect(setResults).toHaveBeenCalledWith(search("python"));
  });

  it("handles a rejected current search and clears results", async () => {
    const db = createMockDb();
    const setResults = vi.fn();
    const error = new Error("Database search failed");

    db.notes.toArray.mockRejectedValueOnce(error);

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      await expect(
        runCommandPaletteSearch(
          db,
          "python",
          () => true,
          setResults
        )
      ).resolves.toBeUndefined();

      expect(consoleError).toHaveBeenCalledWith(
        "CommandPalette search failed:",
        error
      );

      expect(setResults).toHaveBeenCalledTimes(1);
      expect(setResults).toHaveBeenCalledWith([]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("prevents an obsolete successful search from overwriting newer results", async () => {
    const db = createMockDb();
    const setResults = vi.fn();
    const deferred = createDeferred();
    let active = true;

    db.routines.toArray.mockReturnValueOnce(deferred.promise);

    const oldSearch = runCommandPaletteSearch(
      db,
      "python",
      () => active,
      setResults
    );

    active = false;

    await runCommandPaletteSearch(
      db,
      "walk",
      () => true,
      setResults
    );

    deferred.resolve(createEntities().routines);
    await oldSearch;

    expect(setResults).toHaveBeenCalledTimes(1);
    expect(setResults).toHaveBeenCalledWith(search("walk"));
  });

  it("prevents an obsolete failed search from clearing newer results", async () => {
    const db = createMockDb();
    const setResults = vi.fn();
    const deferred = createDeferred();
    let active = true;

    db.notes.toArray.mockReturnValueOnce(deferred.promise);

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const oldSearch = runCommandPaletteSearch(
        db,
        "python",
        () => active,
        setResults
      );

      active = false;

      await runCommandPaletteSearch(
        db,
        "walk",
        () => true,
        setResults
      );

      deferred.reject(new Error("Obsolete search failed"));

      await expect(oldSearch).resolves.toBeUndefined();

      expect(setResults).toHaveBeenCalledTimes(1);
      expect(setResults).toHaveBeenCalledWith(search("walk"));
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });
});