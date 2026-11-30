import { describe, expect, it } from "vitest";
import { httpContract } from "../../../tests/contracts/http.contract";
import { make } from "../../../tests/helpers/factory";
import type { Reply } from "../../../tests/helpers/fake-http";
import { fake } from "../../../tests/helpers/fakes";
import type { HttpResult } from "../ports";
import { createBudgetedHttp } from "./budget";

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
