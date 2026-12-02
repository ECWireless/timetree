import { describe, expect, it } from "vitest";

import { assertLocalTestDatabases } from "../support/local-database-guard";

const local = "postgresql://synthetic:synthetic@127.0.0.1:5432/timetree_test";
const remote = "postgresql://synthetic:synthetic@db.example.test:5432/timetree";

describe("assertLocalTestDatabases", () => {
  it.each([
    local,
    "postgres://synthetic@localhost/timetree_test",
    "postgresql://synthetic@[::1]:5432/timetree_test",
    "postgresql:///timetree_test?host=/var/run/postgresql",
  ])("accepts the local database URL %s", (url) => {
    expect(() =>
      assertLocalTestDatabases({ DATABASE_URL: url, DATABASE_URL_UNPOOLED: url }),
    ).not.toThrow();
  });

  it("accepts an unset direct connection", () => {
    expect(() => assertLocalTestDatabases({ DATABASE_URL: local })).not.toThrow();
  });

  it("rejects a remote direct connection even when the pooled URL is local", () => {
    expect(() =>
      assertLocalTestDatabases({ DATABASE_URL: local, DATABASE_URL_UNPOOLED: remote }),
    ).toThrow(/DATABASE_URL_UNPOOLED targets a non-local host/);
  });

  it("rejects a remote pooled connection", () => {
    expect(() => assertLocalTestDatabases({ DATABASE_URL: remote })).toThrow(
      /DATABASE_URL targets a non-local host/,
    );
  });

  it("does not echo the URL or its credentials", () => {
    expect(() => assertLocalTestDatabases({ DATABASE_URL: remote })).toThrow(
      expect.objectContaining({
        message: expect.not.stringMatching(/synthetic|example\.test/),
      }),
    );
  });

  it("honors a host query parameter that overrides a loopback authority", () => {
    expect(() =>
      assertLocalTestDatabases({
        DATABASE_URL: "postgresql://synthetic@localhost/timetree?host=db.example.test",
      }),
    ).toThrow(/non-local host/);
  });

  it.each([
    "postgresql://synthetic@localhost/timetree?host=localhost&host=db.example.test",
    "postgresql://synthetic@db.example.test/timetree?h\tost=/tmp&application_name=a b",
    "postgresql://synthetic@localhost/timetree?host=/tmp ",
    "postgresql://synthetic@db.example.test/timetree?h%6Fst=/tmp&x=%zz",
  ])("rejects URLs node-postgres could resolve differently: %j", (url) => {
    expect(() => assertLocalTestDatabases({ DATABASE_URL: url })).toThrow(
      /non-local host/,
    );
  });

  it("falls back to PGHOST when the URL omits a host", () => {
    expect(() =>
      assertLocalTestDatabases({
        DATABASE_URL: "postgresql:///timetree_test",
        PGHOST: "db.example.test",
      }),
    ).toThrow(/non-local host/);
    expect(() =>
      assertLocalTestDatabases({ DATABASE_URL: "postgresql:///timetree_test" }),
    ).not.toThrow();
  });

  it("rejects an unparseable URL without echoing it", () => {
    expect(() =>
      assertLocalTestDatabases({ DATABASE_URL: "not a url synthetic" }),
    ).toThrow("DATABASE_URL is not a valid database URL.");
  });
});
