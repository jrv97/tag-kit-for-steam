import { describe, expect, it } from "vitest";
import { httpContract } from "../../../tests/contracts/http.contract";
import { make } from "../../../tests/helpers/factory";
import type { Reply } from "../../../tests/helpers/fake-http";
import { fake } from "../../../tests/helpers/fakes";
import type { HttpResult } from "../ports";
import { createBudgetedHttp } from "./budget";
import { WITHHELD } from "./throttle";

httpContract("createBudgetedHttp", (routes) => createBudgetedHttp(fake.http(routes)));

describe("createBudgetedHttp", () => {
  it.each<[string, Reply, HttpResult["kind"]]>([
    ["a 200", { status: 200 }, "response"],
    ["a 429", { status: 429 }, "response"],
    ["a TypeError from fetch", "network-error", "failed"],
  ])("spends a slot on %s and withholds what comes past the budget", async (_, reply, kind) => {
    const [url, limit] = [make.text.url(), make.count()];
    const inner = fake.http([[url, reply]]);
    const http = createBudgetedHttp(inner, limit);
    const got = await Promise.all(Array.from({ length: limit + 1 }, () => http.get(url)));
    expect(got.map((result) => result.kind)).toStrictEqual([
      ...Array.from({ length: limit }, () => kind),
      "withheld",
    ]);
    expect(inner.calls).toHaveLength(limit);
  });

  it("withholds as a pause while a request is out, and as spent once none is", async () => {
    const url = make.text.url();
    const http = createBudgetedHttp(fake.http([[url, { status: 200 }]]), 1);
    const [, overlapping] = await Promise.all([http.get(url), http.get(url)]);
    expect(overlapping).toStrictEqual(WITHHELD);
    expect(await http.get(url)).toStrictEqual({ kind: "withheld", by: "budget" });
  });

  it("gives back the slot of a request the inner Http withheld", async () => {
    const [url, limit] = [make.text.url(), make.count()];
    const inner = fake.withheldHttp();
    const http = createBudgetedHttp(inner, limit);
    for (let sent = 0; sent <= limit; sent += 1) {
      await http.get(url);
    }
    expect(inner.calls).toHaveLength(limit + 1);
  });
});
