"""Check the pins of package.json (AGENTS.md rule 14).

- The pnpm pinned in mise.toml is the one package.json declares in packageManager.
  pnpm-workspace.yaml sets `pmOnFail: error`, so a drift already fails `pnpm install`; this check
  names the two pins and fails earlier, in `check`.
- Every dependency is an exact version. The changelog gate reads a runtime dependency's entry as
  the code the bundles carry, which a range would let the lockfile move.
"""

import re
import tomllib

from repo import ROOT, fail, json_object, json_string, read_json

EXACT = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$")


def main() -> None:
    with (ROOT / "mise.toml").open("rb") as file:
        tools = tomllib.load(file).get("tools", {})
    mise_pnpm = tools.get("pnpm") if isinstance(tools, dict) else None
    if not isinstance(mise_pnpm, str):
        fail("mise.toml: [tools] pnpm must be pinned to an exact version string")
    package = json_object(read_json(ROOT / "package.json"), "package.json")
    manager = json_string(package.get("packageManager"), "package.json packageManager")
    if manager != f"pnpm@{mise_pnpm}":
        fail(f'package.json packageManager is "{manager}", mise.toml pins pnpm {mise_pnpm}')
    ranges = [
        f"{field} {name}: {spec}"
        for field in ("dependencies", "devDependencies")
        for name, spec in json_object(package.get(field, {}), f"package.json {field}").items()
        if not isinstance(spec, str) or not EXACT.match(spec)
    ]
    if ranges:
        fail(f"package.json pins no exact version for {', '.join(ranges)}")


if __name__ == "__main__":
    main()
