import { describe, expect, test } from "bun:test";
import { programDays, type ProgramDay, type SessionChair } from "../src/data/program";
import { buildProgrammeModel } from "../src/lib/programmeDoc";
import { shiftedProgramme } from "../src/lib/proposeSchedule";

const expected: Record<string, SessionChair[]> = {
  S1: [
    { name: "Stine Korreman", affiliation: "Aarhus University / DCPT" },
    { name: "Mauricio Reyes", affiliation: "ARTORG / University of Bern" },
  ],
  S2: [
    { name: "Christian Jamtheim Gustafsson", affiliation: "Skåne University Hospital and Lund University, Sweden" },
    { name: "Jan-Jakob Sonke", affiliation: "Netherlands Cancer Institute" },
  ],
  S3: [
    { name: "Ana Barragán-Montero", affiliation: "UCLouvain, Belgium" },
    { name: "Javier Pascau", affiliation: "U. Carlos III, Madrid" },
  ],
  S4: [
    { name: "Eliana Vasquez Osorio", affiliation: "University of Manchester" },
    { name: "Maarten Terpstra", affiliation: "UMC Utrecht" },
  ],
  S5: [
    { name: "Claudio Fiorino", affiliation: "San Raffaele, Milano" },
    { name: "Peter van Ooijen", affiliation: "UMC Groningen" },
  ],
  S6: [
    { name: "Wouter van Elmpt", affiliation: "Maastro, The Netherlands" },
    { name: "Nico van den Berg", affiliation: "UMC Utrecht" },
  ],
};

const sessionsOf = (days: ProgramDay[]) => days.flatMap((day) => day.rows).filter((row) => row.kind === "session");

describe("session chairs", () => {
  test("all six sessions have the confirmed two chairs and affiliations", () => {
    const sessions = sessionsOf(programDays);
    expect(sessions.map((row) => row.id)).toEqual(Object.keys(expected));
    for (const row of sessions) expect(row.chairs).toEqual(expected[row.id]);
  });

  test("timetable shifting preserves chairs without changing their order", () => {
    const shifted = shiftedProgramme(programDays, { S1: 6, S6: 6 });
    for (const row of sessionsOf(shifted)) expect(row.chairs).toEqual(expected[row.id]);
  });

  test("the Word programme model carries the same chairs", () => {
    const model = buildProgrammeModel({ abstracts: [], decisions: [] });
    for (const row of sessionsOf(model.days as ProgramDay[])) expect(row.chairs).toEqual(expected[row.id]);
  });
});
